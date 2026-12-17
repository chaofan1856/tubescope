import { Prisma } from '@prisma/client';
import { db } from './db';
import { CHINESE_REGIONS, MAX_PAGES, PAGE_SIZE, SUB_RANGES } from './constants';
import { weekStart } from './week';

export type RankQuery = {
  country: string[];
  cat: string;
  range: string;
  min?: number;
  max?: number;
  rate?: number; // 周增长率 ≥，百分比
  recent?: number; // 近 4 周发布 ≥
  lang: string;
  hideHidden: boolean;
  newOnly: boolean;
  ai: boolean;
  aiSub: string;
  chinese: boolean;
  region: string; // 中文博主地区：CN TW HK MY SG other
  q: string;
  sort: string;
  page: number;
};

type SP = Record<string, string | string[] | undefined>;

function one(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v;
}
function num(v: string | string[] | undefined) {
  const s = one(v);
  if (!s) return undefined;
  const n = Number(s);
  return Number.isFinite(n) ? n : undefined;
}

export function parseRankQuery(sp: SP, extra: Partial<RankQuery> = {}): RankQuery {
  const c = one(sp.country);
  return {
    country: c ? c.split(',').filter(Boolean) : [],
    cat: one(sp.cat) || '',
    range: one(sp.range) || '',
    min: num(sp.min),
    max: num(sp.max),
    rate: num(sp.rate),
    recent: num(sp.recent),
    lang: one(sp.lang) || '',
    hideHidden: one(sp.hideHidden) === '1',
    newOnly: one(sp.newOnly) === '1',
    ai: one(sp.ai) === '1',
    aiSub: one(sp.aiSub) || '',
    chinese: one(sp.chinese) === '1',
    region: one(sp.region) || '',
    q: (one(sp.q) || '').trim(),
    sort: one(sp.sort) || 'subs',
    page: Math.min(MAX_PAGES, Math.max(1, Math.floor(num(sp.page) || 1))),
    ...extra
  };
}

export async function buildWhere(q: RankQuery): Promise<Prisma.ChannelWhereInput> {
  const and: Prisma.ChannelWhereInput[] = [{ status: 'ACTIVE' }];
  if (q.country.length) {
    const hasUnknown = q.country.includes('unknown');
    const codes = q.country.filter((c) => c !== 'unknown');
    and.push({ OR: [...(codes.length ? [{ countryCode: { in: codes } }] : []), ...(hasUnknown ? [{ countryCode: null }] : [])] });
  }
  if (q.cat) {
    const cat = await db.category.findUnique({ where: { slug: q.cat }, include: { children: true } });
    if (cat) and.push({ categoryId: { in: [cat.id, ...cat.children.map((c) => c.id)] } });
  }
  const r = SUB_RANGES.find((x) => x.key === q.range);
  const min = q.min ?? r?.min;
  const max = q.max ?? r?.max;
  if (min !== undefined || max !== undefined) {
    and.push({ subscriberCount: { ...(min !== undefined ? { gte: BigInt(Math.floor(min)) } : {}), ...(max !== undefined ? { lt: BigInt(Math.floor(max)) } : {}) } });
  }
  if (q.rate !== undefined) and.push({ weeklyGrowthRate: { gte: q.rate / 100 } });
  if (q.recent !== undefined) and.push({ recentVideos: { gte: Math.ceil(q.recent) } });
  if (q.lang) and.push({ language: q.lang });
  if (q.hideHidden) and.push({ hiddenSubscriberCount: false });
  if (q.newOnly) and.push({ firstIndexedAt: { gte: weekStart() } });
  if (q.ai) and.push({ isAi: true, isAiGenerated: false });
  if (q.aiSub) and.push({ aiSubcategory: q.aiSub });
  if (q.chinese) and.push({ isChinese: true });
  if (q.chinese && q.region) {
    and.push(q.region === 'other' ? { OR: [{ countryCode: null }, { countryCode: { notIn: CHINESE_REGIONS.filter((r) => r !== 'other') } }] } : { countryCode: q.region });
  }
  if (q.q) {
    and.push({
      OR: [
        { title: { contains: q.q, mode: 'insensitive' } },
        { handle: { contains: q.q.replace(/^@/, ''), mode: 'insensitive' } },
        { youtubeId: q.q },
        ...(q.q.length >= 2 ? [{ description: { contains: q.q, mode: 'insensitive' as const } }] : [])
      ]
    });
  }
  return { AND: and };
}

function primaryOrder(sort: string): Prisma.ChannelOrderByWithRelationInput[] {
  const desc = (f: keyof Prisma.ChannelOrderByWithRelationInput) => ({ [f]: { sort: 'desc', nulls: 'last' } }) as Prisma.ChannelOrderByWithRelationInput;
  switch (sort) {
    case 'growth':
      return [desc('weeklySubGrowth'), desc('subscriberCount')];
    case 'rate':
      return [desc('weeklyGrowthRate'), desc('subscriberCount')];
    case 'growth4':
      return [desc('fourWeekSubGrowth'), desc('subscriberCount')];
    case 'views':
      return [desc('viewCount')];
    default:
      return [desc('subscriberCount'), desc('viewCount')];
  }
}

// 订阅数按 3 位有效数字取整，并列非常多；最后加 id 保证分页顺序稳定，不重复不遗漏
export function orderBy(sort: string): Prisma.ChannelOrderByWithRelationInput[] {
  return [...primaryOrder(sort), { id: 'asc' }];
}

export const listSelect = {
  id: true,
  youtubeId: true,
  handle: true,
  title: true,
  thumbnailUrl: true,
  countryCode: true,
  country: { select: { name: true } },
  category: { select: { name: true, nameEn: true, slug: true } },
  subscriberCount: true,
  hiddenSubscriberCount: true,
  viewCount: true,
  weeklySubGrowth: true,
  weeklyGrowthRate: true,
  fourWeekSubGrowth: true,
  isAi: true,
  aiSubcategory: true,
  isChinese: true,
  aiShare: true
} satisfies Prisma.ChannelSelect;

export async function queryRank(q: RankQuery) {
  const where = await buildWhere(q);
  const [rows, total] = await Promise.all([
    db.channel.findMany({ where, orderBy: orderBy(q.sort), skip: (q.page - 1) * PAGE_SIZE, take: PAGE_SIZE, select: listSelect }),
    db.channel.count({ where })
  ]);
  const ids = rows.map((r) => r.id);
  const trends = await trendsFor(ids);
  return { rows: rows.map((r) => ({ ...r, trend: trends[r.id] || [] })), total };
}

/** 每个频道最近 12 周的订阅快照，用于迷你走势图 */
export async function trendsFor(ids: string[]): Promise<Record<string, number[]>> {
  if (!ids.length) return {};
  const snaps = await db.channelSnapshot.findMany({
    where: { channelId: { in: ids }, weekStart: { gte: new Date(weekStart().getTime() - 12 * 7 * 86400000) } },
    orderBy: { week: 'desc' },
    select: { channelId: true, subscriberCount: true }
  });
  const out: Record<string, number[]> = {};
  for (const s of snaps) {
    if (s.subscriberCount === null) continue;
    (out[s.channelId] ||= []).length < 12 && out[s.channelId].unshift(Number(s.subscriberCount));
  }
  return out;
}

export function rankQueryToSearch(q: Partial<RankQuery>) {
  const p = new URLSearchParams();
  if (q.country?.length) p.set('country', q.country.join(','));
  if (q.cat) p.set('cat', q.cat);
  if (q.range) p.set('range', q.range);
  if (q.min !== undefined) p.set('min', String(q.min));
  if (q.max !== undefined) p.set('max', String(q.max));
  if (q.rate !== undefined) p.set('rate', String(q.rate));
  if (q.recent !== undefined) p.set('recent', String(q.recent));
  if (q.lang) p.set('lang', q.lang);
  if (q.hideHidden) p.set('hideHidden', '1');
  if (q.newOnly) p.set('newOnly', '1');
  if (q.aiSub) p.set('aiSub', q.aiSub);
  if (q.chinese) p.set('chinese', '1');
  if (q.region) p.set('region', q.region);
  if (q.q) p.set('q', q.q);
  if (q.sort && q.sort !== 'subs') p.set('sort', q.sort);
  if (q.page && q.page > 1) p.set('page', String(q.page));
  return p.toString();
}

/** 页码超过最后一页时跳到最后一页（避免出现「第 201–30 名」） */
export function lastPageUrl(path: string, sp: Record<string, string | string[] | undefined>, page: number, total: number): string | null {
  const last = Math.max(1, Math.ceil(Math.min(total, MAX_PAGES * PAGE_SIZE) / PAGE_SIZE));
  if (page <= last) return null;
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) if (k !== 'page' && v !== undefined) p.set(k, Array.isArray(v) ? v.join(',') : v);
  if (last > 1) p.set('page', String(last));
  const qs = p.toString();
  return qs ? `${path}?${qs}` : path;
}
