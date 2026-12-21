import { db } from '@/lib/db';
import { clientIp, hit } from '@/lib/ratelimit';

export const dynamic = 'force-dynamic';

/** 广告曝光：广告进入可视区域后由浏览器上报（爬虫不执行脚本，不会虚增） */
export async function POST(req: Request) {
  try {
    const body = JSON.parse(await req.text());
    const ids = Array.isArray(body?.ids) ? Array.from(new Set(body.ids.filter((x: unknown) => typeof x === 'string' && x.length <= 40))).slice(0, 8) : [];
    if (ids.length && hit('adimp:' + clientIp(), 120, 60_000)) {
      // 只给正在投放的广告计数
      await db.ad.updateMany({ where: { id: { in: ids as string[] }, enabled: true, startAt: { lte: new Date() }, OR: [{ endAt: null }, { endAt: { gt: new Date() } }] }, data: { impressions: { increment: 1 } } });
    }
  } catch {}
  return new Response(null, { status: 204 });
}
