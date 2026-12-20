export const dynamic = 'force-dynamic';
import { z } from 'zod';
import { db } from '@/lib/db';
import { forget } from '@/lib/cache';
import { api, requireUser } from '@/lib/session';

const Body = z.object({ weeklyDigest: z.boolean(), alertThreshold: z.boolean(), alertFilters: z.boolean(), marketing: z.boolean() }).partial();

export const PATCH = api(async (req: Request) => {
  const s = await requireUser();
  const data = Body.parse(await req.json());
  await db.user.update({ where: { id: s.uid }, data });
  forget(`user:${s.uid}`);
  return { ok: true };
});
