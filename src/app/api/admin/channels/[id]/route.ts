export const dynamic = 'force-dynamic';
import { db } from '@/lib/db';
import { api, HttpError, requireAdmin } from '@/lib/session';
import { plain } from '@/lib/format';
import { audit } from '@/lib/audit';
import { ChannelInput, ensureCountry, toChannelData } from '@/lib/channelForm';

type Ctx = { params: { id: string } };

export const GET = api(async (_req: Request, { params }: Ctx) => {
  await requireAdmin();
  const ch = await db.channel.findUnique({ where: { id: params.id }, include: { snapshots: { orderBy: { weekStart: 'desc' }, take: 12 } } });
  if (!ch) throw new HttpError(404, '频道不存在');
  const logs = await db.auditLog.findMany({ where: { entity: 'channel', entityId: params.id }, orderBy: { createdAt: 'desc' }, take: 20 });
  return { channel: plain(ch), logs: plain(logs) };
});

export const PATCH = api(async (req: Request, { params }: Ctx) => {
  const s = await requireAdmin();
  const before = await db.channel.findUnique({ where: { id: params.id } });
  if (!before) throw new HttpError(404, '频道不存在');
  const v = ChannelInput.partial().parse(await req.json());
  const data = toChannelData(v);
  if (data.youtubeId && data.youtubeId !== before.youtubeId && (await db.channel.findUnique({ where: { youtubeId: data.youtubeId } }))) throw new HttpError(409, '该 YouTube 频道 ID 已被其他频道使用');
  await ensureCountry(data.countryCode);
  const newId = data.youtubeId !== undefined && data.youtubeId !== before.youtubeId;
  // 换了频道 ID 或 handle：下次采集优先重新查询
  if (newId || (data.handle !== undefined && data.handle !== before.handle)) data.lastCheckedAt = null;
  // 改成另一个频道：旧频道的每日快照不能用来计算新频道的增长
  if (newId && before.youtubeId) {
    await db.channelDaily.deleteMany({ where: { channelId: params.id } });
    Object.assign(data, { weeklySubGrowth: null, weeklyGrowthRate: null, fourWeekSubGrowth: null, weeklyViewGrowth: null, recentVideos: null });
  }
  const after = await db.channel.update({ where: { id: params.id }, data });
  await audit(s.uid, 'update', 'channel', params.id, before, after);
  return { ok: true };
});

// 删除：默认软删除（状态改为已下榜），?hard=1 时彻底删除（连同快照）
export const DELETE = api(async (req: Request, { params }: Ctx) => {
  const s = await requireAdmin();
  const before = await db.channel.findUnique({ where: { id: params.id } });
  if (!before) throw new HttpError(404, '频道不存在');
  if (new URL(req.url).searchParams.get('hard') === '1') {
    await db.channel.delete({ where: { id: params.id } });
    await audit(s.uid, 'delete', 'channel', params.id, before, null);
  } else {
    // 采集会自动恢复备注以「采集未返回」开头的下榜频道；管理员手动下榜时改掉这个备注，避免被自动恢复
    const autoNote = before.note?.startsWith('采集未返回');
    await db.channel.update({ where: { id: params.id }, data: { status: 'REMOVED', weeklySubGrowth: null, weeklyGrowthRate: null, fourWeekSubGrowth: null, weeklyViewGrowth: null, recentVideos: null, ...(autoNote ? { note: `管理员下榜（${new Date().toISOString().slice(0, 10)}）` } : {}) } });
    await audit(s.uid, 'remove', 'channel', params.id, { status: before.status }, { status: 'REMOVED' });
  }
  return { ok: true };
});
