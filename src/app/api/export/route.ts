export const dynamic = 'force-dynamic';
import { db } from '@/lib/db';
import { buildWhere, orderBy, parseRankQuery } from '@/lib/rank';
import { getSession } from '@/lib/session';
import { MAX_PAGES, PAGE_SIZE } from '@/lib/constants';

function csvCell(v: unknown) {
  let s = v === null || v === undefined ? '' : String(v);
  // 防止 CSV 公式注入：文本以 = + - @ 制表符或回车开头时前置单引号（数字不处理）
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

// 导出当前筛选结果，会员和管理员可用，最多 1,000 条
export async function GET(req: Request) {
  const s = await getSession();
  if (!s) return Response.json({ error: '请先登录' }, { status: 401 });
  const user = await db.user.findUnique({ where: { id: s.uid } });
  if (user?.plan === 'free' && s.role !== 'ADMIN') return Response.json({ error: '导出为会员功能' }, { status: 403 });
  const sp = Object.fromEntries(new URL(req.url).searchParams.entries());
  const q = parseRankQuery(sp);
  const rows = await db.channel.findMany({
    where: await buildWhere(q),
    orderBy: orderBy(q.sort),
    take: MAX_PAGES * PAGE_SIZE,
    include: { country: true, category: true }
  });
  const head = ['排名', '频道', 'handle', 'YouTube ID', '国家', '分类', '订阅数', '周增长', '周增长率', '4周增长', '总播放', '视频数'];
  const lines = rows.map((r, i) =>
    [i + 1, r.title, r.handle, r.youtubeId, r.country?.name, r.category?.name, r.subscriberCount, r.weeklySubGrowth, r.weeklyGrowthRate, r.fourWeekSubGrowth, r.viewCount, r.videoCount].map(csvCell).join(',')
  );
  const body = '﻿' + [head.join(','), ...lines].join('\n');
  return new Response(body, { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="tubescope-${Date.now()}.csv"` } });
}
