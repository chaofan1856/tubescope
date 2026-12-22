export const dynamic = 'force-dynamic';
import { parseRankQuery, queryRank } from '@/lib/rank';
import { plain } from '@/lib/format';
import { MAX_ROWS } from '@/lib/constants';
import { clientIp, hit } from '@/lib/ratelimit';
import { isSharedIp } from '@/lib/ip';

// 列表滚动加载：参数与 /rank 的筛选参数相同，再加 offset。每次 100 条，最多到第 1,000 条，不做 count。
export async function GET(req: Request) {
  // 只接受本站列表组件发起的请求：带自定义请求头，浏览器标记为同源
  const site = req.headers.get('sec-fetch-site');
  if (req.headers.get('x-ts-list') !== '1' || (site && site !== 'same-origin')) return Response.json({ error: 'Forbidden' }, { status: 403 });
  const ip = clientIp();
  // 看完一个完整列表需要 9 次请求；额度按多人共用一个 IP 留宽
  if (!hit(`rows:${ip}`, isSharedIp(ip) ? 3000 : 300, 60_000)) return Response.json({ error: '请求太频繁，请稍后再试' }, { status: 429 });
  const sp = Object.fromEntries(new URL(req.url).searchParams.entries());
  const offset = Math.floor(Number(sp.offset));
  if (!Number.isFinite(offset) || offset < 0 || offset >= MAX_ROWS) return Response.json({ rows: [] });
  const { rows } = await queryRank(parseRankQuery(sp), { offset, count: false });
  return Response.json({ rows: plain(rows) }, { headers: { 'Cache-Control': 'private, max-age=60', Vary: 'x-ts-list' } });
}
