export const dynamic = 'force-dynamic';
import { cdb } from '@/lib/cache';
import { clientIp, hit } from '@/lib/ratelimit';
import { isSharedIp } from '@/lib/ip';
import { cleanText } from '@/lib/safe';

// 频道对比页的搜索建议：按名称或 handle 匹配，返回订阅最多的 8 个
export async function GET(req: Request) {
  const site = req.headers.get('sec-fetch-site');
  if (req.headers.get('x-ts-list') !== '1' || (site && site !== 'same-origin')) return Response.json({ error: 'Forbidden' }, { status: 403 });
  const ip = clientIp();
  if (!hit(`suggest:${ip}`, isSharedIp(ip) ? 1200 : 120, 60_000)) return Response.json({ error: '请求太频繁，请稍后再试' }, { status: 429 });
  const q = cleanText(new URL(req.url).searchParams.get('q') || '').trim().slice(0, 60);
  if (!q) return Response.json({ rows: [] });
  const rows = await cdb.channel.findMany({
    where: { status: 'ACTIVE', OR: [{ title: { contains: q, mode: 'insensitive' } }, { handle: { contains: q.replace(/^@/, ''), mode: 'insensitive' } }] },
    orderBy: [{ subscriberCount: { sort: 'desc', nulls: 'last' } }, { id: 'asc' }],
    take: 8,
    select: { id: true, title: true, handle: true, thumbnailUrl: true, subscriberCount: true }
  });
  return Response.json({ rows: rows.map((r) => ({ ...r, subscriberCount: r.subscriberCount === null ? null : Number(r.subscriberCount) })) });
}
