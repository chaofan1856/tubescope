import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';

/** 广告图片：内容不可变（替换图片会生成新 id），可长期缓存 */
export async function GET(_: Request, { params }: { params: { id: string } }) {
  const img = await db.adImage.findUnique({ where: { id: params.id } }).catch(() => null);
  if (!img) return new Response('Not found', { status: 404 });
  return new Response(img.data, {
    headers: {
      'content-type': img.mime,
      'content-length': String(img.size),
      'cache-control': 'public, max-age=31536000, immutable',
      'x-content-type-options': 'nosniff',
      'content-security-policy': "default-src 'none'"
    }
  });
}
