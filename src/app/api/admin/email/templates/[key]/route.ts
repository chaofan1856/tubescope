export const dynamic = 'force-dynamic';
import { z } from 'zod';
import { db } from '@/lib/db';
import { api, requireAdmin } from '@/lib/session';
import { audit } from '@/lib/audit';

const Body = z.object({ name: z.string().min(1).max(60), subject: z.string().min(1).max(200), html: z.string().min(1).max(50_000), enabled: z.boolean() });

export const PUT = api(async (req: Request, { params }: { params: { key: string } }) => {
  const s = await requireAdmin();
  const b = Body.parse(await req.json());
  await db.emailTemplate.upsert({ where: { key: params.key }, create: { key: params.key, name: b.name, subject: b.subject, html: b.html, enabled: b.enabled }, update: b });
  await audit(s.uid, 'update', 'emailTemplate', params.key, undefined, { subject: b.subject, enabled: b.enabled });
  return { ok: true };
});
