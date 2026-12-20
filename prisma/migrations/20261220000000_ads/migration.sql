-- 广告位与广告图片
CREATE TABLE "Ad" (
    "id" TEXT NOT NULL,
    "slot" TEXT NOT NULL,
    "advertiser" TEXT,
    "title" TEXT NOT NULL,
    "subtitle" TEXT,
    "cta" TEXT,
    "linkUrl" TEXT NOT NULL,
    "imageId" TEXT,
    "mobileImageId" TEXT,
    "lang" TEXT NOT NULL DEFAULT 'all',
    "weight" INTEGER NOT NULL DEFAULT 1,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "startAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endAt" TIMESTAMP(3),
    "impressions" INTEGER NOT NULL DEFAULT 0,
    "clicks" INTEGER NOT NULL DEFAULT 0,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Ad_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Ad_slot_enabled_idx" ON "Ad"("slot", "enabled");

CREATE TABLE "AdImage" (
    "id" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "data" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AdImage_pkey" PRIMARY KEY ("id")
);
