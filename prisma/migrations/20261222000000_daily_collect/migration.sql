-- 每日采集：每日快照表、频道检查时间、任务统计字段
ALTER TABLE "Channel" ADD COLUMN "lastCheckedAt" TIMESTAMP(3);
UPDATE "Channel" SET "lastCheckedAt" = "lastSyncedAt" WHERE "lastSyncedAt" IS NOT NULL;
CREATE INDEX "Channel_lastCheckedAt_idx" ON "Channel"("lastCheckedAt");

ALTER TABLE "CollectionJob" ADD COLUMN "day" DATE,
ADD COLUMN "channelsAdded" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "searchUsed" INTEGER NOT NULL DEFAULT 0;
CREATE INDEX "CollectionJob_day_idx" ON "CollectionJob"("day");

CREATE TABLE "ChannelDaily" (
    "channelId" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "subscriberCount" BIGINT,
    "viewCount" BIGINT,
    "videoCount" INTEGER,
    CONSTRAINT "ChannelDaily_pkey" PRIMARY KEY ("channelId", "day")
);
ALTER TABLE "ChannelDaily" ADD CONSTRAINT "ChannelDaily_channelId_fkey" FOREIGN KEY ("channelId") REFERENCES "Channel"("id") ON DELETE CASCADE ON UPDATE CASCADE;
-- 按天清理旧数据用；数据按日期顺序写入，BRIN 索引只占几十 KB
CREATE INDEX "ChannelDaily_day_idx" ON "ChannelDaily" USING BRIN ("day");

-- 用最近 5 周的周快照作为起点；没有对应日期数据的日子，增长会显示为空，积累 7 天后恢复
INSERT INTO "ChannelDaily" ("channelId", "day", "subscriberCount", "viewCount", "videoCount")
SELECT "channelId", LEAST(GREATEST("createdAt"::date, "weekStart"), "weekStart" + 6), "subscriberCount", "viewCount", "videoCount"
FROM "ChannelSnapshot" WHERE "weekStart" >= CURRENT_DATE - 35
ON CONFLICT DO NOTHING;

-- 已保存的 SEO 文案：每周（一）更新 → 每日更新
UPDATE "SeoTemplate" SET "description" = replace(replace("description", '每周一更新', '每日更新'), '每周更新', '每日更新')
WHERE "description" LIKE '%每周%更新%';
UPDATE "Setting" SET "value" = replace("value"::text, '每周更新', '每日更新')::jsonb WHERE "key" = 'seo' AND "value"::text LIKE '%每周更新%';
