import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { db } from '@/lib/db';
import { api, HttpError, requireAdmin } from '@/lib/session';
import { audit } from '@/lib/audit';
import { clearAdCache } from '@/lib/ads';
import { AdBody } from '@/lib/adForm';

export const dynamic = 'force-dynamic';

/** 删除不再被任何广告引用的图片 */
async function dropImages(ids: (string | null)[]) {
  const list = ids.filter(Boolean) as string[];
  if (!list.length) return;
  const used = await db.ad.findMany({ where: { OR: [{ imageId: { in: list } }, { mobileImageId: { in: list } }] }, select: { imageId: true, mobileImageId: true } });
  const keep = new Set(used.flatMap((u) => [u.imageId, u.mobileImageId]));
  const drop = list.filter((x) => !keep.has(x));
  if (drop.length) await db.adImage.deleteMany({ where: { id: { in: drop } } });
}

export const PUT = api(async (req: Request, { params }: { params: { id: string } }) => {
  const s = await requireAdmin();
  const before = await db.ad.findUnique({ where: { id: params.id } });
  if (!before) throw new HttpError(404, '广告不存在');
  const json = await req.json();
  // 只切换启用状态
  const toggle = z.object({ enabled: z.boolean() }).strict().safeParse(json);
  const data = toggle.success ? toggle.data : AdBody.parse(json);
  const ad = await db.ad.update({ where: { id: params.id }, data: data as Prisma.AdUncheckedUpdateInput });
  if (!toggle.success) await dropImages([before.imageId, before.mobileImageId]);
  clearAdCache();
  await audit(s.uid, 'update', 'ad', ad.id, { title: before.title, enabled: before.enabled }, data);
  return { ad };
});

export const DELETE = api(async (_: Request, { params }: { params: { id: string } }) => {
  const s = await requireAdmin();
  const before = await db.ad.findUnique({ where: { id: params.id } });
  if (!before) throw new HttpError(404, '广告不存在');
  await db.ad.delete({ where: { id: params.id } });
  await dropImages([before.imageId, before.mobileImageId]);
  clearAdCache();
  await audit(s.uid, 'delete', 'ad', before.id, { title: before.title, slot: before.slot });
  return { ok: true };
});
