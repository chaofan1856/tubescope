-- AlterTable
ALTER TABLE "Category" ADD COLUMN     "nameEn" TEXT;

-- AlterTable
ALTER TABLE "Channel" ADD COLUMN     "isChinese" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "Channel_isChinese_status_idx" ON "Channel"("isChinese", "status");


-- 已有分类补上英文名
UPDATE "Category" SET "nameEn" = 'Entertainment' WHERE "slug" = 'entertainment' AND "nameEn" IS NULL;
UPDATE "Category" SET "nameEn" = 'Music' WHERE "slug" = 'music' AND "nameEn" IS NULL;
UPDATE "Category" SET "nameEn" = 'Kids Songs' WHERE "slug" = 'music-kids' AND "nameEn" IS NULL;
UPDATE "Category" SET "nameEn" = 'Devotional Music' WHERE "slug" = 'music-devotional' AND "nameEn" IS NULL;
UPDATE "Category" SET "nameEn" = 'Film Music' WHERE "slug" = 'music-film' AND "nameEn" IS NULL;
UPDATE "Category" SET "nameEn" = 'K-pop' WHERE "slug" = 'music-kpop' AND "nameEn" IS NULL;
UPDATE "Category" SET "nameEn" = 'Gaming' WHERE "slug" = 'gaming' AND "nameEn" IS NULL;
UPDATE "Category" SET "nameEn" = 'People & Blogs' WHERE "slug" = 'people-blogs' AND "nameEn" IS NULL;
UPDATE "Category" SET "nameEn" = 'Lifestyle' WHERE "slug" = 'lifestyle' AND "nameEn" IS NULL;
UPDATE "Category" SET "nameEn" = 'Vlog' WHERE "slug" = 'vlog' AND "nameEn" IS NULL;
UPDATE "Category" SET "nameEn" = 'Education' WHERE "slug" = 'education' AND "nameEn" IS NULL;
UPDATE "Category" SET "nameEn" = 'Kids Education' WHERE "slug" = 'kids-education' AND "nameEn" IS NULL;
UPDATE "Category" SET "nameEn" = 'Science & Tech' WHERE "slug" = 'science-tech' AND "nameEn" IS NULL;
UPDATE "Category" SET "nameEn" = 'Tech Reviews' WHERE "slug" = 'tech-review' AND "nameEn" IS NULL;
UPDATE "Category" SET "nameEn" = 'AI' WHERE "slug" = 'ai' AND "nameEn" IS NULL;
UPDATE "Category" SET "nameEn" = 'Comedy' WHERE "slug" = 'comedy' AND "nameEn" IS NULL;
UPDATE "Category" SET "nameEn" = 'Sports' WHERE "slug" = 'sports' AND "nameEn" IS NULL;
UPDATE "Category" SET "nameEn" = 'News & Politics' WHERE "slug" = 'news-politics' AND "nameEn" IS NULL;
UPDATE "Category" SET "nameEn" = 'Howto & Style' WHERE "slug" = 'howto-style' AND "nameEn" IS NULL;
UPDATE "Category" SET "nameEn" = 'Film & Animation' WHERE "slug" = 'film-animation' AND "nameEn" IS NULL;
UPDATE "Category" SET "nameEn" = 'Pets & Animals' WHERE "slug" = 'pets-animals' AND "nameEn" IS NULL;
UPDATE "Category" SET "nameEn" = 'Autos & Vehicles' WHERE "slug" = 'autos' AND "nameEn" IS NULL;
UPDATE "Category" SET "nameEn" = 'Travel & Events' WHERE "slug" = 'travel-events' AND "nameEn" IS NULL;
UPDATE "Category" SET "nameEn" = 'Nonprofits & Activism' WHERE "slug" = 'nonprofits' AND "nameEn" IS NULL;
UPDATE "Category" SET "nameEn" = 'Religion' WHERE "slug" = 'religion' AND "nameEn" IS NULL;

-- 国家为中国大陆/港澳台的已有频道标为中文博主
UPDATE "Channel" SET "isChinese" = true WHERE "countryCode" IN ('CN', 'TW', 'HK', 'MO');
