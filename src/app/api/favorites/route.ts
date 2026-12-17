export const dynamic = 'force-dynamic';
import { z } from 'zod';
import { db } from '@/lib/db';
import { api, HttpError, requireUser } from '@/lib/session';

const Body = z.object({ channelId: z.string().min(1) });
const FREE_LIMIT = 20;

export const POST = api(async (req: Request) => {
  const s = await requireUser();
  const { channelId } = Body.parse(await req.json());
  const user = await db.user.findUnique({ where: { id: s.uid } });
  if (user?.plan === 'free' && (await db.favorite.count({ where: { userId: s.uid } })) >= FREE_LIMIT) throw new HttpError(403, `免费用户最多收藏 ${FREE_LIMIT} 个频道`);
  await db.favorite.upsert({ where: { userId_channelId: { userId: s.uid, channelId } }, create: { userId: s.uid, channelId }, update: {} });
  return { ok: true };
});

export const DELETE = api(async (req: Request) => {
  const s = await requireUser();
  const { channelId } = Body.parse(await req.json());
  await db.favorite.deleteMany({ where: { userId: s.uid, channelId } });
  return { ok: true };
});
