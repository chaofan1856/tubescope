export const dynamic = 'force-dynamic';
import { z } from 'zod';
import { db } from '@/lib/db';
import { api, HttpError, requireUser } from '@/lib/session';

const Body = z.object({ name: z.string().min(1).max(60), query: z.string().max(1000) });

export const POST = api(async (req: Request) => {
  const s = await requireUser();
  const b = Body.parse(await req.json());
  if ((await db.savedFilter.count({ where: { userId: s.uid } })) >= 50) throw new HttpError(403, '最多保存 50 个筛选条件');
  const f = await db.savedFilter.create({ data: { userId: s.uid, name: b.name, query: b.query } });
  return { ok: true, id: f.id };
});

export const DELETE = api(async (req: Request) => {
  const s = await requireUser();
  const id = new URL(req.url).searchParams.get('id') || '';
  await db.savedFilter.deleteMany({ where: { id, userId: s.uid } });
  return { ok: true };
});
