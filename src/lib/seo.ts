import type { Metadata } from 'next';
import { db } from './db';
import { cdb } from './cache';
import { getSeo } from './settings';
import { getLang } from './i18n/server';
import { hasEntry, langInfo, LANGS, translate, type Lang } from './i18n';

export const PAGE_TYPES: { key: string; name: string; vars: string[] }[] = [
  { key: 'home', name: '首页', vars: ['siteName'] },
  { key: 'rank', name: '排行榜', vars: ['siteName', 'country', 'category', 'week'] },
  { key: 'channel', name: '频道详情', vars: ['siteName', 'channel', 'subscribers', 'country', 'category'] },
  { key: 'ai', name: 'AI 博主专题', vars: ['siteName', 'week'] },
  { key: 'chinese', name: '中文博主专题', vars: ['siteName', 'week'] },
  { key: 'distribution', name: '数据分布', vars: ['siteName'] },
  { key: 'search', name: '搜索结果', vars: ['siteName', 'q'] },
  { key: 'advertise', name: '广告投放', vars: ['siteName'] },
  { key: 'top', name: '长尾榜单页', vars: ['siteName', 'place', 'topic', 'week', 'n', 'subs'] },
  { key: 'topIndex', name: '榜单大全', vars: ['siteName'] },
  { key: 'compare', name: '频道对比', vars: ['siteName'] },
  { key: 'methodology', name: '数据说明', vars: ['siteName'] }
];

export const SEO_TEMPLATE_DEFAULTS: Record<string, { title: string; description: string; noindex?: boolean }> = {
  home: { title: '{siteName} - 全球 YouTube 博主排行榜与增长数据', description: '按国家、分类、订阅层级查询全球订阅 5 万以上的 YouTube 频道排名，每日更新订阅与播放增长。' },
  rank: { title: '{country}{category}YouTube 频道排行榜（{week}）- {siteName}', description: '{country}{category}YouTube 频道订阅数排名、周增长与 12 周趋势，每日更新。' },
  channel: { title: '{channel} 订阅数 {subscribers}，排名与增长趋势 - {siteName}', description: '{channel}（{country} · {category}）当前订阅 {subscribers}，查看每周订阅、播放增长与各维度排名。' },
  ai: { title: 'AI 博主排行榜（{week}）- {siteName}', description: '订阅 5 万以上的 AI 博主排名：AI 资讯、工具测评、编程开发、论文解读等子类，每日更新。' },
  chinese: { title: '中文 YouTube 博主排行榜（{week}）- {siteName}', description: '订阅 5 万以上的中文 YouTube 博主排名，按中国大陆、台湾、香港、马来西亚、新加坡等地区查看，每日更新。' },
  distribution: { title: 'YouTube 博主数据分布 - {siteName}', description: '全球 YouTube 频道按订阅层级、国家、分类的分布情况。' },
  search: { title: '搜索「{q}」- {siteName}', description: '在 {siteName} 中搜索 YouTube 频道。', noindex: true },
  advertise: { title: '广告投放 - {siteName}', description: '在 {siteName} 投放广告：导航下方通栏、频道详情页、专题榜赞助等广告位，触达关注 YouTube 博主数据的运营、品牌与创作者。' },
  top: { title: '{place}{topic} YouTube 博主排行榜 Top 100（{week}）- {siteName}', description: '{place}{topic}订阅最多的 YouTube 频道排名：共收录 {n} 个订阅 5 万以上的频道，合计订阅 {subs}。每日更新订阅数与增长。' },
  topIndex: { title: 'YouTube 博主榜单大全：按国家、分类、语言 - {siteName}', description: '按国家、分类、语言以及国家 × 分类组合浏览 YouTube 博主排行榜，每日更新。' },
  compare: { title: 'YouTube 频道对比：订阅、播放与增长 - {siteName}', description: '免费对比最多 4 个 YouTube 频道的订阅数、播放量、周增长和名次，结果可以用链接分享。' },
  methodology: { title: '数据来源与统计方法 - {siteName}', description: '说明 {siteName} 的数据来源、收录标准、更新频率，以及排名、增长和名次变化的计算方式。' }
};


/** 给路径追加 hl=xx（middleware 会把 ?hl= 写入语言 cookie） */
function withLang(path: string, lang: Lang) {
  const [base, hash] = path.split('#');
  const url = base + (base.includes('?') ? '&' : '?') + `hl=${lang}`;
  return hash !== undefined ? `${url}#${hash}` : url;
}

function fill(tpl: string, vars: Record<string, string | undefined>) {
  return tpl.replace(/\{(\w+)\}/g, (_m, k) => vars[k] ?? '').replace(/\s{2,}/g, ' ').trim();
}

/** 非中文界面的 SEO 模板来自各语言词典的 @seo.<pageType>.title/description（缺失时回退英文） */
function langTemplate(lang: Lang, pageType: string) {
  const key = `@seo.${pageType}.title`;
  if (!hasEntry('en', key)) return null;
  return { title: translate(lang, key), description: translate(lang, `@seo.${pageType}.description`), noindex: SEO_TEMPLATE_DEFAULTS[pageType]?.noindex };
}

export async function pageMeta(pageType: string, vars: Record<string, string | undefined> = {}, path?: string, opts: { noindex?: boolean } = {}): Promise<Metadata> {
  const seo = await getSeo();
  const lang = getLang();
  // 后台可编辑的 SeoTemplate 是中文，只用于中文界面
  const row = lang === 'zh' ? await cdb.seoTemplate.findUnique({ where: { pageType } }).catch(() => null) : null;
  const t = row ?? (lang === 'zh' ? SEO_TEMPLATE_DEFAULTS[pageType] : langTemplate(lang, pageType)) ?? { title: '{siteName}', description: seo.defaultDescription };
  const all = { siteName: seo.siteName, ...vars };
  const title = fill(t.title, all);
  const description = fill(t.description, all) || (lang === 'zh' ? seo.defaultDescription : translate(lang, '@seo.home.description'));
  return {
    title: { absolute: title },
    description,
    robots: t.noindex || opts.noindex ? { index: false, follow: true } : undefined,
    // 每个语言版本以自己为 canonical：中文是不带参数的网址（无 cookie 的爬虫看到的就是中文），其他语言带 ?hl=xx
    alternates: path ? { canonical: lang === 'zh' ? path : withLang(path, lang), languages: hreflangs(path) } : undefined,
    openGraph: { title, description, siteName: seo.siteName, type: 'website', locale: langInfo(lang).og, alternateLocale: LANGS.filter((l) => l.code !== lang).map((l) => l.og), images: seo.ogImage ? [seo.ogImage] : undefined }
  };
}

/** hreflang：每种语言一个网址，x-default 指向中文（不带参数） */
export function hreflangs(path: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const l of LANGS) out[l.code === 'zh' ? 'zh-CN' : l.code] = l.code === 'zh' ? path : withLang(path, l.code);
  out['x-default'] = path;
  return out;
}
