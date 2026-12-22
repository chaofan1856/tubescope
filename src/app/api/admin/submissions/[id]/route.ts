export const dynamic = 'force-dynamic';
import { z } from 'zod';
import { db } from '@/lib/db';
import { api, HttpError, requireAdmin } from '@/lib/session';
import { audit } from '@/lib/audit';
import { sendTemplate } from '@/lib/email';
import { fetchChannelsByIds, parseChannelInput } from '@/lib/youtube';
import { applyCorrection } from '@/lib/submissions';

const Body = z.object({
  action: z.enum(['approve', 'reject']),
  reviewNote: z.string().max(500).optional().nullable(),
  // 认领：未配置 YouTube API 或自动核对失败时，管理员人工确认后可强制通过
  force: z.boolean().optional()
});
const TYPE: Record<string, string> = { ADD: '收录', CLAIM: '认领', CORRECTION: '纠错' };

export const POST = api(async (req: Request, { params }: { params: { id: string } }) => {
  const s = await requireAdmin();
  const b = Body.parse(await req.json());
  const sub = await db.submission.findUnique({ where: { id: params.id }, include: { user: true } });
  if (!sub) throw new HttpError(404, '提交不存在');
  if (sub.status !== 'PENDING') throw new HttpError(409, '该提交已处理');
  const payload = (sub.payload || {}) as any;
  let channelId = sub.channelId;

  // 先抢占：只有仍是 PENDING 的提交能被处理，防止双击或两位管理员同时操作导致重复建档、重复发信
  const claimed = await db.submission.updateMany({
    where: { id: sub.id, status: 'PENDING' },
    data: { status: b.action === 'approve' ? 'APPROVED' : 'REJECTED', reviewNote: b.reviewNote || null, reviewedBy: s.uid, reviewedAt: new Date() }
  });
  if (!claimed.count) throw new HttpError(409, '该提交已被处理');

  try {
    if (b.action === 'approve') {
      if (sub.type === 'ADD') {
        // 新建频道，下次采集时按 ID/handle 补齐统计；订阅数未知前先放观察池
        const p = parseChannelInput(sub.channelUrl);
        if (!p) throw new HttpError(400, '无法从链接解析频道，请在「频道管理」手工新建后再驳回此提交');
        const exists = await db.channel.findFirst({ where: p.youtubeId ? { youtubeId: p.youtubeId } : { handle: { equals: p.handle, mode: 'insensitive' } } });
        if (exists?.status === 'REMOVED' && !exists.note?.startsWith('采集未返回')) throw new HttpError(400, '该频道之前被管理员下榜，如需恢复请先在「频道管理」修改状态');
        // 已在观察池：下次采集优先查询，达到 5 万订阅即上榜
        if (exists && exists.status !== 'ACTIVE') await db.channel.update({ where: { id: exists.id }, data: { lastCheckedAt: null } });
        channelId = exists
          ? exists.id
          : (await db.channel.create({ data: { title: p.handle || p.youtubeId!, handle: p.handle, youtubeId: p.youtubeId, status: 'WATCH', source: 'manual', note: `用户提交（${sub.user.email}）` } })).id;
      } else if (sub.type === 'CORRECTION' && channelId) {
        await applyCorrection(channelId, payload, s.uid);
      } else if (sub.type === 'CLAIM' && channelId) {
        const ch = await db.channel.findUnique({ where: { id: channelId } });
        if (!ch) throw new HttpError(404, '对应频道不存在');
        if (ch.claimedById && ch.claimedById !== sub.userId) throw new HttpError(409, '该频道已被其他用户认领');
        // 有 YouTube API 时自动核对频道简介里是否包含认领码
        const key = process.env.YOUTUBE_API_KEY;
        if (!b.force) {
          if (!key || !ch.youtubeId) throw new HttpError(400, '无法自动核对认领码（未配置 YouTube API 或频道缺少 ID），请人工打开频道简介确认后选择「人工确认通过」');
          const yt = (await fetchChannelsByIds([ch.youtubeId], key))[0];
          if (!yt || !payload.claimCode || !yt.description.includes(payload.claimCode)) throw new HttpError(400, `频道简介中没有找到认领码 ${payload.claimCode || ''}，请让用户添加后再审核`);
        }
        // 条件更新：两个用户的认领同时被通过时，只有一个能成功
        const claimed = await db.channel.updateMany({ where: { id: channelId, OR: [{ claimedById: null }, { claimedById: sub.userId }] }, data: { claimedById: sub.userId, claimedAt: new Date() } });
        if (!claimed.count) throw new HttpError(409, '该频道已被其他用户认领');
        await audit(s.uid, 'claim', 'channel', channelId, { claimedById: ch.claimedById }, { claimedById: sub.userId });
      }
    }
  } catch (e) {
    // 处理失败时把提交恢复为待审核，管理员可以修正后重试
    await db.submission.update({ where: { id: sub.id }, data: { status: 'PENDING', reviewNote: null, reviewedBy: null, reviewedAt: null } });
    if (e instanceof Error && !(e instanceof HttpError)) throw new HttpError(400, e.message);
    throw e;
  }

  if (channelId !== sub.channelId) await db.submission.update({ where: { id: sub.id }, data: { channelId } });
  await audit(s.uid, b.action, 'submission', sub.id, { status: 'PENDING' }, { status: b.action });
  await sendTemplate('submission_result', sub.user.email, {
    channel: sub.channelUrl,
    type: TYPE[sub.type],
    result: b.action === 'approve' ? '已通过' : '未通过',
    note: b.reviewNote || ''
  }).catch(() => null);
  return { ok: true, channelId };
});
