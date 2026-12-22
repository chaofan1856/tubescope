import { Prisma } from '@prisma/client';
import { cdb } from './cache';
import { LANGUAGES, PAGE_SIZE } from './constants';
import { categoryLabel, countryLabel, hasEntry, langInfo, Lang, tidy, translate } from './i18n';
import { topList } from './lists';

// 长尾榜单页：/top/country/jp、/top/category/gaming、/top/country/jp/gaming、/top/language/ja
// 页面内容全部来自数据库实时聚合；频道数不足的页面照常展示，但不让搜索引擎收录，也不进 sitemap。

/** 少于这个频道数的榜单页设为 noindex，避免低质量页面 */
export const TOP_INDEX_MIN = 10;

export type TopSpec = { country?: string; cat?: string; lang?: string };

type Cat = { id: number; slug: string; name: string; nameEn: string | null; parentId: number | null };

export type Resolved = {
  spec: TopSpec;
  country: { code: string; name: string } | null;
  category: (Cat & { ids: number[]; parent: Cat | null }) | null;
  language: string | null;
};

const LANG_KEYS = new Set(LANGUAGES.map((l) => l.key));

/** URL 段 → 榜单条件；格式不对返回 null（页面 404） */
export function parseTopSeg(seg: string[]): TopSpec | null {
  let s: string[];
  try {
    s = seg.map((x) => decodeURIComponent(x));
  } catch {
    return null; // 非法的 URL 编码，按 404 处理
  }
  if (s[0] === 'country' && (s.length === 2 || s.length === 3) && /^[a-z]{2}$/.test(s[1])) {
    return s.length === 3 ? { country: s[1].toUpperCase(), cat: s[2] } : { country: s[1].toUpperCase() };
  }
  if (s[0] === 'category' && s.length === 2) return { cat: s[1] };
  if (s[0] === 'language' && s.length === 2 && LANG_KEYS.has(s[1])) return { lang: s[1] };
  return null;
}

export function topPath(s: TopSpec): string {
  if (s.lang) return `/top/language/${s.lang}`;
  if (s.country) return `/top/country/${s.country.toLowerCase()}${s.cat ? `/${s.cat}` : ''}`;
  if (s.cat) return `/top/category/${s.cat}`;
  return '/top';
}

export async function resolveSpec(spec: TopSpec): Promise<Resolved | null> {
  const [country, cat] = await Promise.all([
    spec.country ? cdb.country.findUnique({ where: { code: spec.country }, select: { code: true, name: true } }) : null,
    spec.cat ? cdb.category.findUnique({ where: { slug: spec.cat }, include: { children: { select: { id: true } }, parent: true } }) : null
  ]);
  if ((spec.country && !country) || (spec.cat && !cat)) return null;
  return {
    spec,
    country,
    category: cat
      ? {
          id: cat.id,
          slug: cat.slug,
          name: cat.name,
          nameEn: cat.nameEn,
          parentId: cat.parentId,
          parent: cat.parent ? { id: cat.parent.id, slug: cat.parent.slug, name: cat.parent.name, nameEn: cat.parent.nameEn, parentId: cat.parent.parentId } : null,
          ids: [cat.id, ...cat.children.map((c) => c.id)]
        }
      : null,
    language: spec.lang || null
  };
}

const langNames = new Map<Lang, Intl.DisplayNames>();
export function languageLabel(code: string, lang: Lang): string {
  if (lang === 'zh') return LANGUAGES.find((l) => l.key === code)?.label || code;
  try {
    let dn = langNames.get(lang);
    if (!dn) langNames.set(lang, (dn = new Intl.DisplayNames([langInfo(lang).locale, 'en'], { type: 'language' })));
    return dn.of(code) || code;
  } catch {
    return code;
  }
}

/**
 * 标题用的两段文字，按界面语言拼：
 * 中文「{place}{topic} YouTube 博主排行榜」→ 日本游戏类 YouTube 博主排行榜
 * 英文「Top {topic} YouTube Channels{place}」→ Top Gaming YouTube Channels in Japan
 */
export function topLabels(r: Resolved, lang: Lang) {
  const country = r.country ? countryLabel(r.country.code, r.country.name, lang) : '';
  const cat = r.category ? categoryLabel(r.category, lang) : '';
  const language = r.language ? languageLabel(r.language, lang) : '';
  // 拼接方式由各语言词典里的 @top.* 模板决定（中文见 i18n/zh.ts）
  // 只有国家、没有主题时，有的语言需要另一种写法（如俄语去掉破折号），用 @top.placeOnly
  const placeKey = !cat && !language && hasEntry(lang, '@top.placeOnly') ? '@top.placeOnly' : '@top.place';
  const place = country ? translate(lang, placeKey, { country }) : '';
  const topic = cat ? translate(lang, '@top.topicCat', { cat }) : language ? translate(lang, '@top.topicLang', { language }) : '';
  return { place, topic, country, cat, language };
}

/**
 * 排行榜页 / 同类频道的标题：非中文语言复用长尾榜单页的标题模板（{place}{topic}），
 * 国家或分类为空时也能拼成通顺的句子；中文沿用「{country}{category}YouTube 频道排行榜」。
 */
export function rankHeading(lang: Lang, country: string, category: string): string {
  if (lang === 'zh') return tidy(translate(lang, '@rank.title', { country, category }));
  const topic = category ? translate(lang, '@top.topicCat', { cat: category }) : '';
  const placeKey = !category && hasEntry(lang, '@top.placeOnly') ? '@top.placeOnly' : '@top.place';
  const place = country ? translate(lang, placeKey, { country }) : '';
  // 没有国家和分类时，去掉模板末尾悬空的冒号（如俄语「Топ YouTube-каналов:」）
  return tidy(translate(lang, '{place}{topic} YouTube 博主排行榜', { place, topic })).replace(/\s*[:：]$/, '');
}

export function topWhere(r: Resolved): Prisma.ChannelWhereInput {
  return {
    status: 'ACTIVE',
    ...(r.country ? { countryCode: r.country.code } : {}),
    ...(r.category ? { categoryId: { in: r.category.ids } } : {}),
    ...(r.language ? { language: r.language } : {})
  };
}

function cond(r: Pick<Resolved, 'country' | 'category' | 'language'>) {
  const parts = [Prisma.sql`status = 'ACTIVE'`];
  if (r.country) parts.push(Prisma.sql`"countryCode" = ${r.country.code}`);
  if (r.category) parts.push(Prisma.sql`"categoryId" IN (${Prisma.join(r.category.ids)})`);
  if (r.language) parts.push(Prisma.sql`language = ${r.language}`);
  return Prisma.join(parts, ' AND ');
}

export type TopStats = { n: number; known: number; subs: number; views: number; median: number | null; million: number; growth: number; growthN: number };

async function stats(r: Resolved): Promise<TopStats> {
  const [row] = await cdb.$queryRaw<Record<string, number | null>[]>`
    SELECT count(*)::int AS n,
      count("subscriberCount")::int AS known,
      coalesce(sum("subscriberCount"), 0)::float8 AS subs,
      coalesce(sum("viewCount"), 0)::float8 AS views,
      percentile_cont(0.5) WITHIN GROUP (ORDER BY "subscriberCount")::float8 AS median,
      count(*) FILTER (WHERE "subscriberCount" >= 1000000)::int AS million,
      coalesce(sum("weeklySubGrowth"), 0)::float8 AS growth,
      count("weeklySubGrowth")::int AS "growthN"
    FROM "Channel" WHERE ${cond(r)}`;
  return {
    n: row.n ?? 0,
    known: row.known ?? 0,
    subs: row.subs ?? 0,
    views: row.views ?? 0,
    median: row.median,
    million: row.million ?? 0,
    growth: row.growth ?? 0,
    growthN: row.growthN ?? 0
  };
}

export type FacetLink = { href: string; label: string; n: number };

/** 同一条件下按国家分组的频道数（不含国家条件） */
async function countryFacet(r: Resolved, lang: Lang, hrefOf: (code: string) => string, limit = 16): Promise<FacetLink[]> {
  const rows = await cdb.$queryRaw<{ code: string; name: string; n: number }[]>`
    SELECT c."countryCode" AS code, co.name, count(*)::int AS n
    FROM "Channel" c JOIN "Country" co ON co.code = c."countryCode"
    WHERE ${cond({ ...r, country: null })}
    GROUP BY 1, 2 ORDER BY n DESC, code LIMIT ${limit + 1}`;
  return rows
    .filter((x) => x.code !== r.country?.code)
    .slice(0, limit)
    .map((x) => ({ href: hrefOf(x.code), label: countryLabel(x.code, x.name, lang), n: x.n }));
}

/** 同一条件下按一级分类汇总（子分类计入父分类，不含分类条件） */
async function categoryFacet(r: Resolved, lang: Lang, hrefOf: (slug: string) => string, limit = 16): Promise<FacetLink[]> {
  const rows = await cdb.$queryRaw<{ id: number; n: number }[]>`
    SELECT "categoryId" AS id, count(*)::int AS n FROM "Channel"
    WHERE ${cond({ ...r, category: null })} AND "categoryId" IS NOT NULL GROUP BY 1`;
  const cats = await cdb.category.findMany({ select: { id: true, slug: true, name: true, nameEn: true, parentId: true } });
  const byId = new Map(cats.map((c) => [c.id, c]));
  const sum = new Map<number, number>();
  for (const x of rows) {
    const c = byId.get(x.id);
    if (!c) continue;
    const top = c.parentId ?? c.id;
    sum.set(top, (sum.get(top) || 0) + x.n);
  }
  const skip = r.category ? r.category.parentId ?? r.category.id : null;
  return [...sum.entries()]
    .filter(([id]) => id !== skip)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([id, n]) => {
      const c = byId.get(id)!;
      return { href: hrefOf(c.slug), label: categoryLabel(c, lang), n };
    });
}

/** 榜单页的排序方式（?by=）。默认按订阅数，其他方式不单独收录 */
export const TOP_BY = ['subs', 'growth', 'rate', 'growth4', 'views', 'decline'] as const;
export type TopBy = (typeof TOP_BY)[number];
export const parseBy = (v: unknown): TopBy => (TOP_BY as readonly unknown[]).includes(v) ? (v as TopBy) : 'subs';

export async function topPageData(r: Resolved, lang: Lang, by: TopBy = 'subs') {
  const where = topWhere(r);
  const [s, lead, listed, growth, declineN] = await Promise.all([
    stats(r),
    topList(where, 'subs', 3),
    topList(by === 'decline' ? { ...where, weeklySubGrowth: { lt: 0 } } : where, by, PAGE_SIZE),
    topList({ ...where, weeklySubGrowth: { gt: 0 } }, 'growth', 1),
    cdb.channel.count({ where: { ...where, weeklySubGrowth: { lt: 0 } } })
  ]);

  // 相关榜单（内链）：按页面类型给出不同的分组
  const related: { title: string; links: FacetLink[] }[] = [];
  const cc = r.country?.code.toLowerCase();
  if (r.language) {
    related.push({ title: 'countries', links: await countryFacet(r, lang, (c) => topPath({ country: c })) });
  } else if (r.country && r.category) {
    related.push({ title: 'sameCatOtherCountries', links: await countryFacet(r, lang, (c) => topPath({ country: c, cat: r.category!.slug })) });
    related.push({ title: 'sameCountryOtherCats', links: await categoryFacet(r, lang, (slug) => `/top/country/${cc}/${slug}`) });
  } else if (r.country) {
    related.push({ title: 'catsInCountry', links: await categoryFacet(r, lang, (slug) => `/top/country/${cc}/${slug}`) });
    related.push({ title: 'otherCountries', links: await countryFacet({ ...r, country: null }, lang, (c) => topPath({ country: c })).then((l) => l.filter((x) => x.href !== topPath({ country: r.country!.code }))) });
  } else if (r.category) {
    related.push({ title: 'countriesInCat', links: await countryFacet(r, lang, (c) => topPath({ country: c, cat: r.category!.slug })) });
    related.push({ title: 'otherCats', links: await categoryFacet({ ...r, category: null }, lang, (slug) => topPath({ cat: slug })).then((l) => l.filter((x) => x.href !== topPath({ cat: r.category!.parent?.slug ?? r.category!.slug }))) });
  }
  return { stats: s, lead, rows: listed, growth, declineN, related: related.filter((g) => g.links.length) };
}

export type TopIndexItem = { spec: TopSpec; href: string; n: number };

/** 所有有频道的榜单组合及频道数：入口页和 sitemap 共用 */
export async function topIndex() {
  const [byCountry, byCat, byLang, byCombo, cats, countries] = await Promise.all([
    cdb.$queryRaw<{ code: string; n: number }[]>`SELECT "countryCode" AS code, count(*)::int AS n FROM "Channel" WHERE status = 'ACTIVE' AND "countryCode" IS NOT NULL GROUP BY 1`,
    cdb.$queryRaw<{ id: number; n: number }[]>`SELECT "categoryId" AS id, count(*)::int AS n FROM "Channel" WHERE status = 'ACTIVE' AND "categoryId" IS NOT NULL GROUP BY 1`,
    cdb.$queryRaw<{ lang: string; n: number }[]>`SELECT language AS lang, count(*)::int AS n FROM "Channel" WHERE status = 'ACTIVE' AND language IS NOT NULL GROUP BY 1`,
    cdb.$queryRaw<{ code: string; id: number; n: number }[]>`SELECT "countryCode" AS code, "categoryId" AS id, count(*)::int AS n FROM "Channel" WHERE status = 'ACTIVE' AND "countryCode" IS NOT NULL AND "categoryId" IS NOT NULL GROUP BY 1, 2`,
    cdb.category.findMany({ orderBy: [{ parentId: 'asc' }, { sort: 'asc' }], select: { id: true, slug: true, name: true, nameEn: true, parentId: true } }),
    cdb.country.findMany({ select: { code: true, name: true } })
  ]);
  const catById = new Map(cats.map((c) => [c.id, c]));
  const countryName = new Map(countries.map((c) => [c.code, c.name]));

  // 子分类的频道同时计入父分类
  const catN = new Map<number, number>();
  for (const x of byCat) {
    const c = catById.get(x.id);
    if (!c) continue;
    catN.set(c.id, (catN.get(c.id) || 0) + x.n);
    if (c.parentId) catN.set(c.parentId, (catN.get(c.parentId) || 0) + x.n);
  }
  const comboN = new Map<string, number>();
  for (const x of byCombo) {
    const c = catById.get(x.id);
    if (!c || !countryName.has(x.code)) continue;
    for (const id of c.parentId ? [c.id, c.parentId] : [c.id]) {
      const k = `${x.code}|${id}`;
      comboN.set(k, (comboN.get(k) || 0) + x.n);
    }
  }

  const sortN = <T extends { n: number }>(a: T[]) => a.sort((x, y) => y.n - x.n);
  return {
    countries: sortN(byCountry.filter((x) => countryName.has(x.code)).map((x) => ({ code: x.code, name: countryName.get(x.code)!, n: x.n, href: topPath({ country: x.code }) }))),
    categories: cats.filter((c) => catN.get(c.id)).map((c) => ({ ...c, n: catN.get(c.id)!, href: topPath({ cat: c.slug }) })),
    languages: sortN(byLang.filter((x) => LANG_KEYS.has(x.lang)).map((x) => ({ key: x.lang, n: x.n, href: topPath({ lang: x.lang }) }))),
    combos: sortN(
      [...comboN.entries()].map(([k, n]) => {
        const [code, id] = k.split('|');
        const c = catById.get(Number(id))!;
        return { code, countryName: countryName.get(code)!, cat: c, n, href: topPath({ country: code, cat: c.slug }) };
      })
    )
  };
}

/** sitemap 用：频道数达到收录门槛的榜单页 */
export async function topSitemapPaths(): Promise<string[]> {
  const ix = await topIndex();
  return [
    ...ix.countries.filter((x) => x.n >= TOP_INDEX_MIN).map((x) => x.href),
    ...ix.categories.filter((x) => x.n >= TOP_INDEX_MIN).map((x) => x.href),
    ...ix.languages.filter((x) => x.n >= TOP_INDEX_MIN).map((x) => x.href),
    ...ix.combos.filter((x) => x.n >= TOP_INDEX_MIN).map((x) => x.href)
  ];
}
