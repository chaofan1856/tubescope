export const dynamic = 'force-dynamic';
import { z } from 'zod';
import { db } from '@/lib/db';
import { api, HttpError, requireUser } from '@/lib/session';

const Body = z.object({ channelId: z.string().min(1) });
const MAX_FAVORITES = 1000; // 免费不限量，只设防滥用上限

export const POST = api(async (req: Request) => {
  const s = await requireUser();
  const { channelId } = Body.parse(await req.json());
  if ((await db.favorite.count({ where: { userId: s.uid } })) >= MAX_FAVORITES) throw new HttpError(403, '最多收藏 {n} 个频道', { n: MAX_FAVORITES });
  await db.favorite.upsert({ where: { userId_channelId: { userId: s.uid, channelId } }, create: { userId: s.uid, channelId }, update: {} });
  return { ok: true };
});

export const DELETE = api(async (req: Request) => {
  const s = await requireUser();
  const { channelId } = Body.parse(await req.json());
  await db.favorite.deleteMany({ where: { userId: s.uid, channelId } });
  return { ok: true };
});
