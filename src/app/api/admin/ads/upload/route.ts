import { db } from '@/lib/db';
import { api, HttpError, requireAdmin } from '@/lib/session';
import { AD_IMAGE_MAX, sniffImage } from '@/lib/ads';

export const dynamic = 'force-dynamic';

export const POST = api(async (req: Request) => {
  await requireAdmin();
  const form = await req.formData();
  const file = form.get('file');
  if (!(file instanceof Blob)) throw new HttpError(400, '没有收到图片');
  if (file.size > AD_IMAGE_MAX) throw new HttpError(400, '图片不能超过 1.5MB');
  const buf = new Uint8Array(await file.arrayBuffer());
  const mime = sniffImage(buf);
  if (!mime) throw new HttpError(400, '只支持 PNG、JPG、WebP、GIF 图片');
  const img = await db.adImage.create({ data: { mime, size: buf.length, data: Buffer.from(buf) }, select: { id: true } });
  // 顺手清理一天前上传、但没被任何广告使用的图片
  await db.$executeRaw`DELETE FROM "AdImage" i WHERE i."createdAt" < now() - interval '1 day'
    AND NOT EXISTS (SELECT 1 FROM "Ad" a WHERE a."imageId" = i.id OR a."mobileImageId" = i.id)`.catch(() => {});
  return { id: img.id };
});
