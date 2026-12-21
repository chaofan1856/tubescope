import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { clientIp, hit } from '@/lib/ratelimit';

export const dynamic = 'force-dynamic';

/** 广告点击：计数后跳转到广告主链接。同一 IP 对同一广告 30 秒内只计一次 */
export async function GET(req: Request, { params }: { params: { id: string } }) {
  const ad = await db.ad.findUnique({ where: { id: params.id }, select: { id: true, linkUrl: true } }).catch(() => null);
  if (!ad) return NextResponse.redirect(new URL('/', req.url), 302);
  if (hit(`adclick:${clientIp()}:${ad.id}`, 1, 30_000)) {
    // 只给正在投放的广告计数
    await db.ad.updateMany({ where: { id: ad.id, enabled: true, startAt: { lte: new Date() }, OR: [{ endAt: null }, { endAt: { gt: new Date() } }] }, data: { clicks: { increment: 1 } } }).catch(() => {});
  }
  return NextResponse.redirect(ad.linkUrl, { status: 302, headers: { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
}
