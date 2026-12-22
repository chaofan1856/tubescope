// 访问统计、搜索记录这类高频写入先放内存，每 5 秒（或攒够 200 条）批量写一次库
import { Prisma } from '@prisma/client';
import { db } from './db';
import { cleanText } from './safe';

const pv: Prisma.PageViewCreateManyInput[] = [];
const sl: Prisma.SearchLogCreateManyInput[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;

async function flush() {
  timer = null;
  const a = pv.splice(0, pv.length);
  const b = sl.splice(0, sl.length);
  await Promise.all([
    a.length ? db.pageView.createMany({ data: a }).catch((e) => console.error('pageView flush', e)) : null,
    b.length ? db.searchLog.createMany({ data: b }).catch((e) => console.error('searchLog flush', e)) : null
  ]);
}

function schedule() {
  if (pv.length + sl.length >= 200) void flush();
  else if (!timer) timer = setTimeout(flush, 5000);
}

export function logPageView(row: Prisma.PageViewCreateManyInput) {
  if (pv.length < 5000) pv.push({ ...row, path: cleanText(row.path), referrer: row.referrer ? cleanText(row.referrer) : null });
  schedule();
}

export function logSearch(row: Prisma.SearchLogCreateManyInput) {
  if (sl.length < 5000) sl.push({ ...row, q: cleanText(row.q) });
  schedule();
}
