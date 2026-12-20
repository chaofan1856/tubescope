export const dynamic = 'force-dynamic';
import { parseRankQuery, queryRank } from '@/lib/rank';
import { plain } from '@/lib/format';
import { MAX_ROWS } from '@/lib/constants';
import { clientIp, hit } from '@/lib/ratelimit';

// 列表滚动加载：参数与 /rank 的筛选参数相同，再加 offset。每次 100 条，最多到第 1,000 条，不做 count。
export async function GET(req: Request) {
  if (!hit(`rows:${clientIp()}`, 120, 60_000)) return Response.json({ error: '请求太频繁，请稍后再试' }, { status: 429 });
  const sp = Object.fromEntries(new URL(req.url).searchParams.entries());
  const offset = Math.floor(Number(sp.offset));
  if (!Number.isFinite(offset) || offset < 0 || offset >= MAX_ROWS) return Response.json({ rows: [] });
  const { rows } = await queryRank(parseRankQuery(sp), { offset, count: false });
  return Response.json({ rows: plain(rows) }, { headers: { 'Cache-Control': 'public, max-age=60' } });
}
