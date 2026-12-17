export const dynamic = 'force-dynamic';
import { z } from 'zod';
import { randomBytes } from 'crypto';
import { db } from '@/lib/db';
import { api, HttpError, requireUser } from '@/lib/session';
import { AI_SUBCATEGORIES } from '@/lib/constants';
import { applyCorrection } from '@/lib/submissions';
import { limit } from '@/lib/ratelimit';

const Body = z.object({
  type: z.enum(['ADD', 'CLAIM', 'CORRECTION']),
  channelUrl: z.string().min(2).max(300),
  channelId: z.string().max(40).optional().nullable(),
  note: z.string().max(1000).optional().nullable(),
  payload: z
    .object({
      countryCode: z.string().regex(/^[A-Z]{2}$/, '国家代码应为两位大写字母').optional().nullable(),
      categorySlug: z.string().max(60).optional().nullable(),
      isAi: z.boolean().optional().nullable(),
      isChinese: z.boolean().optional().nullable(),
      aiSubcategory: z.enum(AI_SUBCATEGORIES as [string, ...string[]]).optional().nullable()
    })
    .optional()
    .nullable()
});

export const POST = api(async (req: Request) => {
  const s = await requireUser();
  limit(`submit:${s.uid}`, 30, 60 * 60_000, '提交太频繁，请稍后再试');
  const b = Body.parse(await req.json());
  if (b.type !== 'ADD' && !b.channelId) {
    // 认领 / 纠错需要对应到已收录频道
    throw new HttpError(400, '请先识别出已收录的频道，再认领或纠错');
  }
  const channel = b.channelId ? await db.channel.findUnique({ where: { id: b.channelId }, select: { id: true, claimedById: true } }) : null;
  if (b.channelId && !channel) throw new HttpError(404, '频道不存在');
  if (b.type === 'CLAIM' && channel?.claimedById) {
    throw new HttpError(409, channel.claimedById === s.uid ? '你已经认领了这个频道' : '该频道已被认领，如有异议请联系我们');
  }

  // 已认领频道的认领人修改国家、分类等，直接生效，不需要审核
  if (b.type === 'CORRECTION' && channel?.claimedById === s.uid) {
    const r = await applyCorrection(channel.id, b.payload || {}, s.uid);
    const sub = await db.submission.create({
      data: { userId: s.uid, type: 'CORRECTION', channelUrl: b.channelUrl.trim(), channelId: channel.id, note: b.note || null, payload: b.payload || {}, status: 'APPROVED', reviewNote: '认领人直接修改', reviewedAt: new Date() }
    });
    return { ok: true, id: sub.id, applied: r.changed };
  }

  const pending = await db.submission.count({ where: { userId: s.uid, status: 'PENDING' } });
  if (pending >= 20) throw new HttpError(429, '待审核的提交太多，请等审核后再提交');
  const claimCode = b.type === 'CLAIM' ? `TS-${randomBytes(4).toString('hex').toUpperCase()}` : undefined;
  const sub = await db.submission.create({
    data: {
      userId: s.uid,
      type: b.type,
      channelUrl: b.channelUrl.trim(),
      channelId: b.channelId || null,
      note: b.note || null,
      payload: { ...(b.payload || {}), ...(claimCode ? { claimCode } : {}) }
    }
  });
  return { ok: true, id: sub.id, claimCode };
});
