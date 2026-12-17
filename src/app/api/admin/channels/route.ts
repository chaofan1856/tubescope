export const dynamic = 'force-dynamic';
import { Prisma } from '@prisma/client';
import { db } from '@/lib/db';
import { api, HttpError, requireAdmin } from '@/lib/session';
import { plain } from '@/lib/format';
import { audit } from '@/lib/audit';
import { ChannelInput, ensureCountry, toChannelData } from '@/lib/channelForm';

// 后台频道列表：不受 1,000 条限制，支持按状态、来源、关键词筛选
export const GET = api(async (req: Request) => {
  await requireAdmin();
  const sp = new URL(req.url).searchParams;
  const page = Math.max(1, Number(sp.get('page') || 1));
  const size = Math.min(100, Math.max(10, Number(sp.get('size') || 20)));
  const and: Prisma.ChannelWhereInput[] = [];
  const q = sp.get('q')?.trim();
  if (q) and.push({ OR: [{ title: { contains: q, mode: 'insensitive' } }, { handle: { contains: q, mode: 'insensitive' } }, { youtubeId: q }, { id: q }] });
  if (sp.get('status')) and.push({ status: sp.get('status') as any });
  if (sp.get('source')) and.push({ source: sp.get('source')! });
  if (sp.get('country')) and.push({ countryCode: sp.get('country') === 'unknown' ? null : sp.get('country') });
  if (sp.get('categoryId')) and.push({ categoryId: Number(sp.get('categoryId')) });
  if (sp.get('ai') === '1') and.push({ isAi: true });
  if (sp.get('chinese') === '1') and.push({ isChinese: true });
  if (sp.get('locked') === '1') and.push({ NOT: { lockedFields: { isEmpty: true } } });
  if (sp.get('noId') === '1') and.push({ youtubeId: null });
  const where = { AND: and };
  const sortField = ['subscriberCount', 'updatedAt', 'firstIndexedAt', 'weeklySubGrowth'].includes(sp.get('sort') || '') ? sp.get('sort')! : 'subscriberCount';
  const [rows, total] = await Promise.all([
    db.channel.findMany({ where, orderBy: (['subscriberCount', 'weeklySubGrowth'].includes(sortField) ? { [sortField]: { sort: 'desc', nulls: 'last' } } : { [sortField]: 'desc' }) as Prisma.ChannelOrderByWithRelationInput, skip: (page - 1) * size, take: size, include: { country: true, category: true } }),
    db.channel.count({ where })
  ]);
  return { rows: plain(rows), total };
});

export const POST = api(async (req: Request) => {
  const s = await requireAdmin();
  const v = ChannelInput.parse(await req.json());
  const data = toChannelData(v);
  if (data.youtubeId && (await db.channel.findUnique({ where: { youtubeId: data.youtubeId } }))) throw new HttpError(409, '该 YouTube 频道 ID 已存在');
  await ensureCountry(data.countryCode);
  const ch = await db.channel.create({ data: { ...data, source: 'manual' } });
  await audit(s.uid, 'create', 'channel', ch.id, undefined, ch);
  return { ok: true, id: ch.id };
});
