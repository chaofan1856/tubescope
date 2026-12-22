import { MAX_ROWS } from '@/lib/constants';
import type { Prisma } from '@prisma/client';
import { db } from '@/lib/db';
import { api, requireAdmin } from '@/lib/session';
import { audit } from '@/lib/audit';
import { clearAdCache } from '@/lib/ads';
import { AdBody } from '@/lib/adForm';

export const dynamic = 'force-dynamic';

export const GET = api(async () => {
  await requireAdmin();
  const ads = await db.ad.findMany({ orderBy: [{ enabled: 'desc' }, { startAt: 'desc' }], take: MAX_ROWS });
  return { ads };
});

export const POST = api(async (req: Request) => {
  const s = await requireAdmin();
  const b = AdBody.parse(await req.json());
  const ad = await db.ad.create({ data: b as Prisma.AdUncheckedCreateInput });
  clearAdCache();
  await audit(s.uid, 'create', 'ad', ad.id, undefined, b);
  return { ad };
});
