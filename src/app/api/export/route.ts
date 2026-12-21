export const dynamic = 'force-dynamic';
import { db } from '@/lib/db';
import { buildWhere, orderBy, parseRankQuery } from '@/lib/rank';
import { getSession } from '@/lib/session';
import { MAX_ROWS } from '@/lib/constants';
import { hit } from '@/lib/ratelimit';
import { getT } from '@/lib/i18n/server';
import { categoryLabel, countryLabel } from '@/lib/i18n';

function csvCell(v: unknown) {
  let s = v === null || v === undefined ? '' : String(v);
  // 防止 CSV 公式注入：文本以 = + - @ 制表符或回车开头时前置单引号（数字不处理）
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

// 导出当前筛选结果：登录用户免费使用，最多 1,000 条；每人每分钟最多 10 次
export async function GET(req: Request) {
  const t = getT();
  const s = await getSession();
  if (!s) return Response.json({ error: t('请先登录') }, { status: 401 });
  if (!hit(`export:${s.uid}`, 10, 60_000)) return Response.json({ error: t('导出太频繁，请稍后再试') }, { status: 429 });
  const sp = Object.fromEntries(new URL(req.url).searchParams.entries());
  const q = parseRankQuery(sp);
  const rows = await db.channel.findMany({
    where: await buildWhere(q),
    orderBy: orderBy(q.sort),
    take: MAX_ROWS,
    include: { country: true, category: true }
  });
  // 表头和国家/分类名按用户语言输出
  const head = [t('排名'), t('频道'), 'handle', 'YouTube ID', t('国家'), t('分类'), t('订阅数'), t('周增长'), t('周增长率'), t('4 周增长'), t('总播放'), t('视频数')];
  const lines = rows.map((r, i) =>
    [i + 1, r.title, r.handle, r.youtubeId, r.countryCode ? countryLabel(r.countryCode, r.country?.name, t.lang) : '', categoryLabel(r.category, t.lang), r.subscriberCount, r.weeklySubGrowth, r.weeklyGrowthRate, r.fourWeekSubGrowth, r.viewCount, r.videoCount].map(csvCell).join(',')
  );
  const body = '﻿' + [head.join(','), ...lines].join('\n');
  return new Response(body, { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="tubescope-${Date.now()}.csv"` } });
}
