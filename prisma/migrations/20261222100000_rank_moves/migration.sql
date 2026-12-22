-- 国家、分类内名次，以及与 7 天前相比的名次变化（正数 = 上升）。由采集任务每天重算
ALTER TABLE "Channel" ADD COLUMN "rankCountry" INTEGER,
ADD COLUMN "rankCategory" INTEGER,
ADD COLUMN "rankMove" INTEGER,
ADD COLUMN "rankMoveCountry" INTEGER,
ADD COLUMN "rankMoveCategory" INTEGER;
