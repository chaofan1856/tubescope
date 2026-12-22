import { Prisma } from '@prisma/client';
import { getLang, getT } from './i18n/server';
import { categoryLabel, countryLabel } from './i18n';
import { cdb } from './cache';
import { plain } from './format';
import { listSelect, orderBy, trendsFor } from './rank';
import { isoWeek } from './week';
import type { RankRow } from '@/components/RankTable';

export async function topList(where: Prisma.ChannelWhereInput, sort: string, take = 10): Promise<RankRow[]> {
  const rows = await cdb.channel.findMany({ where: { status: 'ACTIVE', ...where }, orderBy: orderBy(sort), take, select: listSelect });
  const trends = await trendsFor(rows.map((r) => r.id));
  return plain(rows.map((r) => ({ ...r, trend: trends[r.id] || [] }))) as RankRow[];
}

/** 本周新跨过 100 万订阅的频道 */
export async function newMillion(take = 10): Promise<RankRow[]> {
  const cands = await cdb.channel.findMany({
    where: { status: 'ACTIVE', subscriberCount: { gte: 1_000_000n, lt: 2_000_000n }, weeklySubGrowth: { not: null } },
    orderBy: [{ weeklySubGrowth: 'desc' }, { id: 'asc' }],
    select: listSelect,
    take: 500
  });
  const hit = cands.filter((c) => Number(c.subscriberCount) - Number(c.weeklySubGrowth) < 1_000_000).slice(0, take);
  const trends = await trendsFor(hit.map((r) => r.id));
  return plain(hit.map((r) => ({ ...r, trend: trends[r.id] || [] }))) as RankRow[];
}

/** 最近一次采集所在的周数；label 按当前界面语言（第 50 周 / Week 50） */
export async function latestWeekLabel() {
  const t = getT();
  const last = await cdb.channelSnapshot.findFirst({ orderBy: { weekStart: 'desc' }, select: { week: true, weekStart: true } });
  if (!last) return { label: t('第 {n} 周', { n: isoWeek().week }), updated: null as Date | null };
  // 更新日期取最近一次采集完成的时间；还没有采集记录（只有样例数据）时用快照所在周
  const job = await cdb.collectionJob.findFirst({ where: { status: { in: ['success', 'partial'] } }, orderBy: { finishedAt: 'desc' }, select: { finishedAt: true } });
  return { label: t('第 {n} 周', { n: Number(last.week.split('-W')[1]) }), updated: job?.finishedAt ?? last.weekStart };
}

export async function categoryOptions() {
  const lang = getLang();
  const cats = await cdb.category.findMany({ orderBy: [{ parentId: 'asc' }, { sort: 'asc' }], include: { parent: true } });
  const tops = cats.filter((c) => !c.parentId);
  const out: { value: string; label: string }[] = [];
  for (const top of tops) {
    out.push({ value: top.slug, label: categoryLabel(top, lang) });
    for (const c of cats.filter((x) => x.parentId === top.id)) out.push({ value: c.slug, label: `${categoryLabel(top, lang)} › ${categoryLabel(c, lang)}` });
  }
  return out;
}

export async function countryOptions() {
  const cs = await cdb.country.findMany({ orderBy: [{ sort: 'asc' }, { name: 'asc' }] });
  const lang = getLang();
  return cs.map((c) => ({ value: c.code, label: countryLabel(c.code, c.name, lang) }));
}
