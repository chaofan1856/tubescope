import { db } from './db';

export async function trafficDaily(days: number) {
  const rows = await db.$queryRaw<{ d: Date; pv: bigint; uv: bigint }[]>`
    SELECT date_trunc('day', "createdAt") AS d, count(*) AS pv, count(DISTINCT "visitorId") AS uv
    FROM "PageView"
    WHERE "createdAt" >= now() - (${days}::int * interval '1 day')
    GROUP BY 1 ORDER BY 1`;
  const map = new Map(rows.map((r) => [r.d.toISOString().slice(0, 10), r]));
  const out: { date: string; pv: number; uv: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
    const r = map.get(d);
    out.push({ date: d, pv: r ? Number(r.pv) : 0, uv: r ? Number(r.uv) : 0 });
  }
  return out;
}

export async function trafficSummary() {
  const [today] = await db.$queryRaw<{ pv: bigint; uv: bigint }[]>`
    SELECT count(*) AS pv, count(DISTINCT "visitorId") AS uv FROM "PageView" WHERE "createdAt" >= date_trunc('day', now())`;
  const [yesterday] = await db.$queryRaw<{ pv: bigint; uv: bigint }[]>`
    SELECT count(*) AS pv, count(DISTINCT "visitorId") AS uv FROM "PageView"
    WHERE "createdAt" >= date_trunc('day', now()) - interval '1 day' AND "createdAt" < date_trunc('day', now())`;
  return { pv: Number(today.pv), uv: Number(today.uv), pvYesterday: Number(yesterday.pv), uvYesterday: Number(yesterday.uv) };
}

export async function topPages(days: number, limit = 10) {
  const rows = await db.$queryRaw<{ path: string; pv: bigint; uv: bigint }[]>`
    SELECT path, count(*) AS pv, count(DISTINCT "visitorId") AS uv FROM "PageView"
    WHERE "createdAt" >= now() - (${days}::int * interval '1 day')
    GROUP BY path ORDER BY pv DESC LIMIT ${limit}`;
  return rows.map((r) => ({ path: r.path, pv: Number(r.pv), uv: Number(r.uv) }));
}

export async function topReferrers(days: number) {
  const rows = await db.$queryRaw<{ referrer: string | null; pv: bigint }[]>`
    SELECT referrer, count(*) AS pv FROM "PageView"
    WHERE "createdAt" >= now() - (${days}::int * interval '1 day')
    GROUP BY referrer`;
  const groups = new Map<string, number>();
  for (const r of rows) {
    let key = '直接访问';
    if (r.referrer) {
      try {
        const host = new URL(r.referrer).hostname.replace(/^www\./, '');
        key = /google|bing|baidu|yandex|duckduckgo|sogou|so\.com/.test(host) ? `搜索引擎 · ${host}` : host;
      } catch {
        key = '其他';
      }
    }
    groups.set(key, (groups.get(key) || 0) + Number(r.pv));
  }
  return [...groups.entries()].map(([source, pv]) => ({ source, pv })).sort((a, b) => b.pv - a.pv).slice(0, 8);
}

export async function topSearches(days: number) {
  const rows = await db.$queryRaw<{ q: string; n: bigint }[]>`
    SELECT lower(q) AS q, count(*) AS n FROM "SearchLog"
    WHERE "createdAt" >= now() - (${days}::int * interval '1 day')
    GROUP BY 1 ORDER BY n DESC LIMIT 10`;
  return rows.map((r) => ({ q: r.q, n: Number(r.n) }));
}
