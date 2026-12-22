import { db } from './db';

/**
 * 重算名次和名次变化，只写有变化的行。排序与榜单一致（订阅 → 播放 → id）。
 * 分类名次按一级分类统计（含子分类），和 /top/category/<一级分类> 的范围一致。
 *
 * 名次变化只在「7 天前也有数据」的频道之间比较：否则每天新收录的频道会把所有人往下挤，
 * 看起来像集体掉名次。
 */
export async function recomputeRanks() {
  await db.$executeRaw`
    WITH b AS (
      SELECT c.id, c."countryCode" AS cc, COALESCE(k."parentId", k.id) AS cat, c."subscriberCount" AS s, c."viewCount" AS v,
        c."subscriberCount" - c."weeklySubGrowth" AS ps, c."viewCount" - COALESCE(c."weeklyViewGrowth", 0) AS pv
      FROM "Channel" c LEFT JOIN "Category" k ON k.id = c."categoryId"
      WHERE c.status = 'ACTIVE' AND c."subscriberCount" IS NOT NULL
    ), r AS (
      SELECT id, cc, cat,
        row_number() OVER (ORDER BY s DESC, v DESC NULLS LAST, id)::int AS g,
        row_number() OVER (PARTITION BY cc ORDER BY s DESC, v DESC NULLS LAST, id)::int AS c,
        row_number() OVER (PARTITION BY cat ORDER BY s DESC, v DESC NULLS LAST, id)::int AS k
      FROM b
    ), m AS (
      SELECT id,
        (row_number() OVER (ORDER BY ps DESC, pv DESC NULLS LAST, id) - row_number() OVER (ORDER BY s DESC, v DESC NULLS LAST, id))::int AS g,
        (row_number() OVER (PARTITION BY cc ORDER BY ps DESC, pv DESC NULLS LAST, id) - row_number() OVER (PARTITION BY cc ORDER BY s DESC, v DESC NULLS LAST, id))::int AS c,
        (row_number() OVER (PARTITION BY cat ORDER BY ps DESC, pv DESC NULLS LAST, id) - row_number() OVER (PARTITION BY cat ORDER BY s DESC, v DESC NULLS LAST, id))::int AS k
      FROM b WHERE ps IS NOT NULL
    ), n AS (
      SELECT r.id, r.g, CASE WHEN r.cc IS NULL THEN NULL ELSE r.c END AS c, CASE WHEN r.cat IS NULL THEN NULL ELSE r.k END AS k,
        m.g AS mg, CASE WHEN r.cc IS NULL THEN NULL ELSE m.c END AS mc, CASE WHEN r.cat IS NULL THEN NULL ELSE m.k END AS mk
      FROM r LEFT JOIN m ON m.id = r.id
    )
    UPDATE "Channel" x SET "rankGlobal" = n.g, "rankCountry" = n.c, "rankCategory" = n.k, "rankMove" = n.mg, "rankMoveCountry" = n.mc, "rankMoveCategory" = n.mk
    FROM n WHERE x.id = n.id
      AND (x."rankGlobal", x."rankCountry", x."rankCategory", x."rankMove", x."rankMoveCountry", x."rankMoveCategory") IS DISTINCT FROM (n.g, n.c, n.k, n.mg, n.mc, n.mk)`;
  await db.$executeRaw`
    UPDATE "Channel" SET "rankGlobal" = NULL, "rankCountry" = NULL, "rankCategory" = NULL, "rankMove" = NULL, "rankMoveCountry" = NULL, "rankMoveCategory" = NULL
    WHERE "rankGlobal" IS NOT NULL AND (status <> 'ACTIVE' OR "subscriberCount" IS NULL)`;
}
