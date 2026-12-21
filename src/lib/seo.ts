import type { Metadata } from 'next';
import { db } from './db';
import { cdb } from './cache';
import { getSeo } from './settings';
import { getLang } from './i18n/server';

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
  { key: 'topIndex', name: '榜单大全', vars: ['siteName'] }
];

export const SEO_TEMPLATE_DEFAULTS: Record<string, { title: string; description: string; noindex?: boolean }> = {
  home: { title: '{siteName} - 全球 YouTube 博主排行榜与增长数据', description: '按国家、分类、订阅层级查询全球订阅 5 万以上的 YouTube 频道排名，每周更新订阅与播放增长。' },
  rank: { title: '{country}{category}YouTube 频道排行榜（{week}）- {siteName}', description: '{country}{category}YouTube 频道订阅数排名、周增长与 12 周趋势，每周一更新。' },
  channel: { title: '{channel} 订阅数 {subscribers}，排名与增长趋势 - {siteName}', description: '{channel}（{country} · {category}）当前订阅 {subscribers}，查看每周订阅、播放增长与各维度排名。' },
  ai: { title: 'AI 博主排行榜（{week}）- {siteName}', description: '订阅 5 万以上的 AI 博主排名：AI 资讯、工具测评、编程开发、论文解读等子类，每周更新。' },
  chinese: { title: '中文 YouTube 博主排行榜（{week}）- {siteName}', description: '订阅 5 万以上的中文 YouTube 博主排名，按中国大陆、台湾、香港、马来西亚、新加坡等地区查看，每周更新。' },
  distribution: { title: 'YouTube 博主数据分布 - {siteName}', description: '全球 YouTube 频道按订阅层级、国家、分类的分布情况。' },
  search: { title: '搜索「{q}」- {siteName}', description: '在 {siteName} 中搜索 YouTube 频道。', noindex: true },
  advertise: { title: '广告投放 - {siteName}', description: '在 {siteName} 投放广告：导航下方通栏、频道详情页、专题榜赞助等广告位，触达关注 YouTube 博主数据的运营、品牌与创作者。' },
  top: { title: '{place}{topic} YouTube 博主排行榜 Top 100（{week}）- {siteName}', description: '{place}{topic}订阅最多的 YouTube 频道排名：共收录 {n} 个订阅 5 万以上的频道，合计订阅 {subs}。每周一更新订阅数与增长。' },
  topIndex: { title: 'YouTube 博主榜单大全：按国家、分类、语言 - {siteName}', description: '按国家、分类、语言以及国家 × 分类组合浏览 YouTube 博主排行榜，每周更新。' }
};

// 英文界面固定用这套模板（后台可编辑的 SeoTemplate 是中文）
export const SEO_TEMPLATE_DEFAULTS_EN: Record<string, { title: string; description: string; noindex?: boolean }> = {
  home: { title: '{siteName} - Global YouTube Creator Rankings & Growth Stats', description: 'Rank YouTube channels with 50K+ subscribers worldwide by country, category and subscriber tier. Subscriber and view growth updated weekly.' },
  rank: { title: 'Top {country} {category} YouTube Channels ({week}) - {siteName}', description: '{country} {category} YouTube channels ranked by subscribers, with weekly growth and 12-week trends. Updated every Monday.' },
  channel: { title: '{channel}: {subscribers} Subscribers, Rankings & Growth - {siteName}', description: '{channel} ({country} · {category}) has {subscribers} subscribers. See weekly subscriber and view growth and rankings across every dimension.' },
  ai: { title: 'Top AI YouTube Creators ({week}) - {siteName}', description: 'Rankings of AI YouTube creators with 50K+ subscribers across AI news, tool reviews, coding, paper explainers and more. Updated weekly.' },
  chinese: { title: 'Top Chinese-language YouTube Creators ({week}) - {siteName}', description: 'Rankings of Chinese-language YouTube creators with 50K+ subscribers, by region: mainland China, Taiwan, Hong Kong, Malaysia, Singapore and more. Updated weekly.' },
  distribution: { title: 'YouTube Creator Distribution Stats - {siteName}', description: 'How YouTube channels worldwide are distributed by subscriber tier, country and category.' },
  search: { title: 'Search "{q}" - {siteName}', description: 'Search YouTube channels on {siteName}.', noindex: true },
  advertise: { title: 'Advertise - {siteName}', description: 'Advertise on {siteName}: below-nav banner, channel page slots and topic sponsorships, reaching marketers, brands and creators who follow YouTube creator data.' },
  top: { title: 'Top 100 {topic} YouTube Channels{place} ({week}) - {siteName}', description: 'The most-subscribed {topic} YouTube channels{place}: {n} channels with 50K+ subscribers tracked, {subs} subscribers combined. Subscriber counts and growth updated every Monday.' },
  topIndex: { title: 'All YouTube Channel Rankings by Country, Category & Language - {siteName}', description: 'Browse YouTube channel rankings by country, category, language and country × category. Updated weekly.' }
};

/** 给路径追加 hl=zh|en（middleware 会把 ?hl= 写入语言 cookie） */
function withLang(path: string, lang: 'zh' | 'en') {
  const [base, hash] = path.split('#');
  const url = base + (base.includes('?') ? '&' : '?') + `hl=${lang}`;
  return hash !== undefined ? `${url}#${hash}` : url;
}

function fill(tpl: string, vars: Record<string, string | undefined>) {
  return tpl.replace(/\{(\w+)\}/g, (_m, k) => vars[k] ?? '').replace(/\s{2,}/g, ' ').trim();
}

export async function pageMeta(pageType: string, vars: Record<string, string | undefined> = {}, path?: string, opts: { noindex?: boolean } = {}): Promise<Metadata> {
  const seo = await getSeo();
  const lang = getLang();
  const row = lang === 'en' ? null : await cdb.seoTemplate.findUnique({ where: { pageType } }).catch(() => null);
  const t = row ?? (lang === 'en' ? SEO_TEMPLATE_DEFAULTS_EN : SEO_TEMPLATE_DEFAULTS)[pageType] ?? { title: '{siteName}', description: seo.defaultDescription };
  const all = { siteName: seo.siteName, ...vars };
  const title = fill(t.title, all);
  const description = fill(t.description, all) || seo.defaultDescription;
  return {
    title: { absolute: title },
    description,
    robots: t.noindex || opts.noindex ? { index: false, follow: true } : undefined,
    // 每个语言版本以自己为 canonical：中文是不带参数的网址（无 cookie 的爬虫看到的就是中文），英文带 ?hl=en
    alternates: path ? { canonical: lang === 'en' ? withLang(path, 'en') : path, languages: { 'zh-CN': path, en: withLang(path, 'en'), 'x-default': path } } : undefined,
    openGraph: { title, description, siteName: seo.siteName, type: 'website', locale: lang === 'en' ? 'en_US' : 'zh_CN', images: seo.ogImage ? [seo.ogImage] : undefined }
  };
}
