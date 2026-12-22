// 榜单大全（/top）的数据：每个国家、分类、语言的汇总和头部频道，全部来自数据库实时聚合（有缓存）
import { cdb } from './cache';
import { topIndex } from './top';

export type Lead = { id: string; title: string; thumb: string | null };
type Agg = { k: string; subs: number; million: number; growth: number | null };
type LeadRow = { k: string; id: string; title: string; thumb: string | null };

export async function hubData() {
  const [ix, country, cat, lang, countryLead, catLead, langLead] = await Promise.all([
    topIndex(),
    cdb.$queryRaw<Agg[]>`
      SELECT "countryCode" AS k, coalesce(sum("subscriberCount"), 0)::float8 AS subs, count(*) FILTER (WHERE "subscriberCount" >= 1000000)::int AS million, sum("weeklySubGrowth")::float8 AS growth
      FROM "Channel" WHERE status = 'ACTIVE' AND "countryCode" IS NOT NULL GROUP BY 1`,
    // 分类按一级分类汇总，子分类计入
    cdb.$queryRaw<Agg[]>`
      SELECT COALESCE(k."parentId", k.id)::text AS k, coalesce(sum(c."subscriberCount"), 0)::float8 AS subs, count(*) FILTER (WHERE c."subscriberCount" >= 1000000)::int AS million, sum(c."weeklySubGrowth")::float8 AS growth
      FROM "Channel" c JOIN "Category" k ON k.id = c."categoryId" WHERE c.status = 'ACTIVE' GROUP BY 1`,
    cdb.$queryRaw<Agg[]>`
      SELECT language AS k, coalesce(sum("subscriberCount"), 0)::float8 AS subs, count(*) FILTER (WHERE "subscriberCount" >= 1000000)::int AS million, sum("weeklySubGrowth")::float8 AS growth
      FROM "Channel" WHERE status = 'ACTIVE' AND language IS NOT NULL GROUP BY 1`,
    cdb.$queryRaw<LeadRow[]>`
      SELECT DISTINCT ON ("countryCode") "countryCode" AS k, id, title, "thumbnailUrl" AS thumb FROM "Channel"
      WHERE status = 'ACTIVE' AND "countryCode" IS NOT NULL AND "subscriberCount" IS NOT NULL
      ORDER BY "countryCode", "subscriberCount" DESC, "viewCount" DESC NULLS LAST, id`,
    cdb.$queryRaw<LeadRow[]>`
      SELECT k, id, title, thumb FROM (
        SELECT COALESCE(k."parentId", k.id)::text AS k, c.id, c.title, c."thumbnailUrl" AS thumb,
          row_number() OVER (PARTITION BY COALESCE(k."parentId", k.id) ORDER BY c."subscriberCount" DESC, c."viewCount" DESC NULLS LAST, c.id) AS rn
        FROM "Channel" c JOIN "Category" k ON k.id = c."categoryId" WHERE c.status = 'ACTIVE' AND c."subscriberCount" IS NOT NULL
      ) x WHERE rn <= 3 ORDER BY k, rn`,
    cdb.$queryRaw<LeadRow[]>`
      SELECT DISTINCT ON (language) language AS k, id, title, "thumbnailUrl" AS thumb FROM "Channel"
      WHERE status = 'ACTIVE' AND language IS NOT NULL AND "subscriberCount" IS NOT NULL
      ORDER BY language, "subscriberCount" DESC, "viewCount" DESC NULLS LAST, id`
  ]);
  const map = <T extends { k: string }>(a: T[]) => new Map(a.map((x) => [x.k, x]));
  const catLeads = new Map<string, Lead[]>();
  for (const x of catLead) catLeads.set(x.k, [...(catLeads.get(x.k) || []), x]);
  return { ix, country: map(country), cat: map(cat), lang: map(lang), countryLead: map(countryLead), langLead: map(langLead), catLeads };
}
