import { cdb } from './cache';

// 数据分布页的统计：全部来自数据库实时聚合，没有估算值。
// 只统计 status = ACTIVE 的频道；空值（未采集）不计入对应维度的分母。

type Row = Record<string, number | string | null>;
const q = <T extends Row>(sql: TemplateStringsArray, ...v: unknown[]) => cdb.$queryRaw<T[]>(sql, ...v);

// href：点进排行榜时用同样的上下限，保证列表数量和层级统计一致
export const TIER_DEFS: { label: string; key: string; href: string }[] = [
  { label: '5万–10万', key: '50k', href: '/rank?min=50000&max=100000' },
  { label: '10万–100万', key: '100k', href: '/rank?min=100000&max=1000000' },
  { label: '100万–1000万', key: '1m', href: '/rank?min=1000000&max=10000000' },
  { label: '1000万–1亿', key: '10m', href: '/rank?min=10000000&max=100000000' },
  { label: '1亿以上', key: '100m', href: '/rank?min=100000000' }
];
export const GROWTH_BUCKETS = ['下降', '0–0.2%', '0.2–0.5%', '0.5–1%', '1–2%', '≥2%'];
export const UPLOAD_BUCKETS = ['0 条', '1–3 条', '4–8 条', '9–16 条', '17 条以上'];
export const YEAR_BUCKETS = ['2008 及以前', '2009–2012', '2013–2016', '2017–2019', '2020–2022', '2023 以后'];

export async function distributionStats() {
  const [overall, tiers, countries, cats, langs, growth, uploads, years, top10, top1pct] = await Promise.all([
    q<{
      total: number; with_subs: number; subs_sum: number; views_sum: number; videos_sum: number; subs_median: number | null; subs_avg: number | null;
      growth_avg: number | null; growth_median: number | null; with_growth: number; weekly_sum: number; unknown_country: number; no_cat: number; hidden: number;
      ai: number; ai_gen: number; zh: number; claimed: number; synced: number; with_year: number; million: number; new_week: number;
    }>`
      SELECT count(*)::int AS total,
        count("subscriberCount")::int AS with_subs,
        coalesce(sum("subscriberCount"), 0)::float8 AS subs_sum,
        coalesce(sum("viewCount"), 0)::float8 AS views_sum,
        coalesce(sum("videoCount"), 0)::float8 AS videos_sum,
        percentile_cont(0.5) WITHIN GROUP (ORDER BY "subscriberCount")::float8 AS subs_median,
        avg("subscriberCount")::float8 AS subs_avg,
        avg("weeklyGrowthRate")::float8 AS growth_avg,
        percentile_cont(0.5) WITHIN GROUP (ORDER BY "weeklyGrowthRate")::float8 AS growth_median,
        count("weeklyGrowthRate")::int AS with_growth,
        coalesce(sum("weeklySubGrowth"), 0)::float8 AS weekly_sum,
        count(*) FILTER (WHERE "countryCode" IS NULL)::int AS unknown_country,
        count(*) FILTER (WHERE "categoryId" IS NULL)::int AS no_cat,
        count(*) FILTER (WHERE "hiddenSubscriberCount")::int AS hidden,
        count(*) FILTER (WHERE "isAi" AND NOT "isAiGenerated")::int AS ai,
        count(*) FILTER (WHERE "isAiGenerated")::int AS ai_gen,
        count(*) FILTER (WHERE "isChinese")::int AS zh,
        count(*) FILTER (WHERE "claimedById" IS NOT NULL)::int AS claimed,
        count("lastSyncedAt")::int AS synced,
        count("publishedAt")::int AS with_year,
        count(*) FILTER (WHERE "subscriberCount" >= 1000000)::int AS million,
        count(*) FILTER (WHERE "firstIndexedAt" >= now() - interval '7 days')::int AS new_week
      FROM "Channel" WHERE status = 'ACTIVE'`,
    q<{ i: number; n: number; subs: number }>`
      SELECT CASE WHEN s < 100000 THEN 0 WHEN s < 1000000 THEN 1 WHEN s < 10000000 THEN 2 WHEN s < 100000000 THEN 3 ELSE 4 END::int AS i,
        count(*)::int AS n, sum(s)::float8 AS subs
      FROM (SELECT "subscriberCount" AS s FROM "Channel" WHERE status = 'ACTIVE' AND "subscriberCount" IS NOT NULL) x GROUP BY 1`,
    q<{ code: string | null; name: string | null; n: number; subs: number; views: number; median: number | null; growth: number; with_growth: number; million: number }>`
      SELECT c."countryCode" AS code, co.name AS name, count(*)::int AS n,
        coalesce(sum(c."subscriberCount"), 0)::float8 AS subs,
        coalesce(sum(c."viewCount"), 0)::float8 AS views,
        percentile_cont(0.5) WITHIN GROUP (ORDER BY c."subscriberCount")::float8 AS median,
        coalesce(sum(c."weeklySubGrowth"), 0)::float8 AS growth,
        count(c."weeklySubGrowth")::int AS with_growth,
        count(*) FILTER (WHERE c."subscriberCount" >= 1000000)::int AS million
      FROM "Channel" c LEFT JOIN "Country" co ON co.code = c."countryCode"
      WHERE c.status = 'ACTIVE' GROUP BY 1, 2 ORDER BY n DESC, subs DESC`,
    q<{ id: number | null; n: number; subs: number; views: number; growth: number }>`
      SELECT "categoryId" AS id, count(*)::int AS n, coalesce(sum("subscriberCount"), 0)::float8 AS subs,
        coalesce(sum("viewCount"), 0)::float8 AS views, coalesce(sum("weeklySubGrowth"), 0)::float8 AS growth
      FROM "Channel" WHERE status = 'ACTIVE' GROUP BY 1`,
    q<{ lang: string | null; n: number }>`
      SELECT "language" AS lang, count(*)::int AS n FROM "Channel" WHERE status = 'ACTIVE' GROUP BY 1 ORDER BY n DESC`,
    q<{ i: number; n: number }>`
      SELECT CASE WHEN r < 0 THEN 0 WHEN r < 0.002 THEN 1 WHEN r < 0.005 THEN 2 WHEN r < 0.01 THEN 3 WHEN r < 0.02 THEN 4 ELSE 5 END::int AS i, count(*)::int AS n
      FROM (SELECT "weeklyGrowthRate" AS r FROM "Channel" WHERE status = 'ACTIVE' AND "weeklyGrowthRate" IS NOT NULL) x GROUP BY 1`,
    q<{ i: number; n: number }>`
      SELECT CASE WHEN v = 0 THEN 0 WHEN v <= 3 THEN 1 WHEN v <= 8 THEN 2 WHEN v <= 16 THEN 3 ELSE 4 END::int AS i, count(*)::int AS n
      FROM (SELECT "recentVideos" AS v FROM "Channel" WHERE status = 'ACTIVE' AND "recentVideos" IS NOT NULL) x GROUP BY 1`,
    q<{ i: number; n: number }>`
      SELECT CASE WHEN y <= 2008 THEN 0 WHEN y <= 2012 THEN 1 WHEN y <= 2016 THEN 2 WHEN y <= 2019 THEN 3 WHEN y <= 2022 THEN 4 ELSE 5 END::int AS i, count(*)::int AS n
      FROM (SELECT extract(year FROM "publishedAt")::int AS y FROM "Channel" WHERE status = 'ACTIVE' AND "publishedAt" IS NOT NULL) x GROUP BY 1`,
    q<{ s: number | null }>`
      SELECT sum(s)::float8 AS s FROM (SELECT "subscriberCount" AS s FROM "Channel" WHERE status = 'ACTIVE' AND "subscriberCount" IS NOT NULL ORDER BY s DESC LIMIT 10) x`,
    q<{ s: number | null; k: number }>`
      WITH r AS (SELECT "subscriberCount" AS s, row_number() OVER (ORDER BY "subscriberCount" DESC) AS rn, count(*) OVER () AS c
        FROM "Channel" WHERE status = 'ACTIVE' AND "subscriberCount" IS NOT NULL)
      SELECT sum(s)::float8 AS s, max(ceil(c * 0.01))::int AS k FROM r WHERE rn <= ceil(c * 0.01)`
  ]);

  const fill = (rows: { i: number; n: number }[], len: number) => Array.from({ length: len }, (_, i) => rows.find((r) => r.i === i)?.n ?? 0);
  return {
    o: overall[0],
    tiers: TIER_DEFS.map((d, i) => ({ ...d, n: tiers.find((r) => r.i === i)?.n ?? 0, subs: tiers.find((r) => r.i === i)?.subs ?? 0 })),
    countries,
    cats,
    langs,
    growth: fill(growth, GROWTH_BUCKETS.length),
    uploads: fill(uploads, UPLOAD_BUCKETS.length),
    years: fill(years, YEAR_BUCKETS.length),
    top10: top10[0]?.s ?? 0,
    top1pct: { subs: top1pct[0]?.s ?? 0, k: top1pct[0]?.k ?? 0 }
  };
}
