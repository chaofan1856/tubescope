-- 列表排序索引：与 src/lib/rank.ts 的 orderBy 一致（DESC NULLS LAST，最后按 id），只覆盖 ACTIVE 频道。
-- Prisma schema 无法表达 NULLS LAST 和部分索引，所以这些索引只写在迁移里；
-- 以后运行 prisma migrate dev 若生成了 DROP 这些索引的语句，请从新迁移里删掉。
CREATE INDEX IF NOT EXISTS "Channel_list_subs_idx" ON "Channel" ("subscriberCount" DESC NULLS LAST, "viewCount" DESC NULLS LAST, "id") WHERE "status" = 'ACTIVE';
CREATE INDEX IF NOT EXISTS "Channel_list_growth_idx" ON "Channel" ("weeklySubGrowth" DESC NULLS LAST, "subscriberCount" DESC NULLS LAST, "id") WHERE "status" = 'ACTIVE';
CREATE INDEX IF NOT EXISTS "Channel_list_rate_idx" ON "Channel" ("weeklyGrowthRate" DESC NULLS LAST, "subscriberCount" DESC NULLS LAST, "id") WHERE "status" = 'ACTIVE';
CREATE INDEX IF NOT EXISTS "Channel_list_growth4_idx" ON "Channel" ("fourWeekSubGrowth" DESC NULLS LAST, "subscriberCount" DESC NULLS LAST, "id") WHERE "status" = 'ACTIVE';
CREATE INDEX IF NOT EXISTS "Channel_list_views_idx" ON "Channel" ("viewCount" DESC NULLS LAST, "id") WHERE "status" = 'ACTIVE';
-- 按国家、按语言的榜单（/rank?country=、/top/country/、/top/language/）
CREATE INDEX IF NOT EXISTS "Channel_list_country_subs_idx" ON "Channel" ("countryCode", "subscriberCount" DESC NULLS LAST, "viewCount" DESC NULLS LAST, "id") WHERE "status" = 'ACTIVE';
CREATE INDEX IF NOT EXISTS "Channel_list_lang_subs_idx" ON "Channel" ("language", "subscriberCount" DESC NULLS LAST, "viewCount" DESC NULLS LAST, "id") WHERE "status" = 'ACTIVE';
