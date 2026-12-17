/**
 * 初始化数据：分类、国家、SEO 模板、邮件模板、管理员账号，以及一批样例频道。
 * 样例频道的订阅数、总播放取自 vidIQ 2026-12-13 公开榜单；没有公开数据的字段留空，
 * 等采集脚本（npm run collect）用 YouTube API 补齐，不编造数值。
 */
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { SEO_TEMPLATE_DEFAULTS } from '../src/lib/seo';
import { EMAIL_TEMPLATE_DEFAULTS } from '../src/lib/email';
import { isoWeek, weekStart } from '../src/lib/week';

const db = new PrismaClient();

const CATEGORIES: [string, string, [string, string][]?][] = [
  ['entertainment', '娱乐'],
  ['music', '音乐', [['music-kids', '儿歌'], ['music-devotional', '宗教音乐'], ['music-film', '影视音乐'], ['music-kpop', 'K-pop']]],
  ['gaming', '游戏'],
  ['people-blogs', '人物与博客', [['lifestyle', '生活方式'], ['vlog', 'Vlog']]],
  ['education', '教育', [['kids-education', '儿童教育']]],
  ['science-tech', '科技', [['tech-review', '科技测评'], ['ai', 'AI']]],
  ['comedy', '喜剧'],
  ['sports', '体育'],
  ['news-politics', '新闻与政治'],
  ['howto-style', '操作指南与时尚'],
  ['film-animation', '电影与动画'],
  ['pets-animals', '宠物与动物'],
  ['autos', '汽车'],
  ['travel-events', '旅游与活动'],
  ['nonprofits', '公益与社会', [['religion', '宗教']]]
];

// 分类英文名（英文界面使用）
const CATEGORY_EN: Record<string, string> = {
  entertainment: 'Entertainment', music: 'Music', 'music-kids': 'Kids Songs', 'music-devotional': 'Devotional Music', 'music-film': 'Film Music', 'music-kpop': 'K-pop',
  gaming: 'Gaming', 'people-blogs': 'People & Blogs', lifestyle: 'Lifestyle', vlog: 'Vlog', education: 'Education', 'kids-education': 'Kids Education',
  'science-tech': 'Science & Tech', 'tech-review': 'Tech Reviews', ai: 'AI', comedy: 'Comedy', sports: 'Sports', 'news-politics': 'News & Politics',
  'howto-style': 'Howto & Style', 'film-animation': 'Film & Animation', 'pets-animals': 'Pets & Animals', autos: 'Autos & Vehicles',
  'travel-events': 'Travel & Events', nonprofits: 'Nonprofits & Activism', religion: 'Religion'
};

const COUNTRIES: [string, string][] = [
  ['US', '美国'], ['IN', '印度'], ['BR', '巴西'], ['ID', '印度尼西亚'], ['MX', '墨西哥'], ['KR', '韩国'], ['JP', '日本'],
  ['AR', '阿根廷'], ['PK', '巴基斯坦'], ['GB', '英国'], ['PH', '菲律宾'], ['TH', '泰国'], ['RU', '俄罗斯'], ['ES', '西班牙'],
  ['VN', '越南'], ['DE', '德国'], ['FR', '法国'], ['CA', '加拿大'], ['TR', '土耳其'], ['EG', '埃及'], ['SA', '沙特阿拉伯'],
  ['CO', '哥伦比亚'], ['BD', '孟加拉国'], ['IT', '意大利'], ['AU', '澳大利亚'], ['TW', '中国台湾'], ['HK', '中国香港'], ['CN', '中国大陆']
];

// [标题, handle(不确定则为空), 国家, 分类 slug, 订阅数, 总播放]
const SAMPLE: [string, string | null, string | null, string, number | null, number | null][] = [
  ['MrBeast', '@MrBeast', 'US', 'entertainment', 530_000_000, 150_000_000_000],
  ['T-Series', '@tseries', 'IN', 'music', 317_000_000, 367_900_000_000],
  ['Cocomelon - Nursery Rhymes', '@CoComelon', 'US', 'music-kids', 203_000_000, null],
  ['SET India', '@SETIndia', 'IN', 'entertainment', 190_000_000, null],
  ['Vlad and Niki', '@VladandNiki', 'US', 'lifestyle', 151_000_000, null],
  ['Stokes Twins', '@StokesTwins', 'US', 'entertainment', 151_000_000, null],
  ['Zee Music Company', '@zeemusiccompany', 'IN', 'music', 123_000_000, 93_700_000_000],
  ["Alan's Universe", null, null, 'entertainment', 104_000_000, null],
  ['ChuChu TV Nursery Rhymes', null, 'IN', 'music-kids', 98_200_000, 61_300_000_000],
  ['Topper Guild', null, null, 'entertainment', 96_300_000, null],
  ['Mark Rober', '@MarkRober', 'US', 'science-tech', 88_200_000, null],
  ['T-Series Bhakti Sagar', null, 'IN', 'music-devotional', 83_800_000, 52_600_000_000],
  ['Tips Official', null, 'IN', 'music-film', 82_900_000, 61_300_000_000],
  ['Shemaroo Filmi Gaane', null, 'IN', 'music-film', 75_200_000, 37_300_000_000],
  ['Sony Music India', '@SonyMusicIndia', 'IN', 'music', 74_100_000, 93_400_000_000],
  ['YRF', null, 'IN', 'music-film', 73_300_000, 63_300_000_000],
  ['Infobells - Hindi', null, 'IN', 'music-kids', 72_900_000, 51_100_000_000],
  ['Wave Music', null, 'IN', 'music', 71_200_000, 50_900_000_000]
];

// 中文博主样例：[标题, handle, 国家, 分类]
const CHINESE_SAMPLE: [string, string, string, string][] = [
  ['李子柒 Liziqi', '@cnliziqi', 'CN', 'lifestyle'],
  ['滇西小哥 Dianxi Xiaoge', '@dianxixiaoge', 'CN', 'lifestyle']
];

// AI 博主样例：只有名称和子类，订阅数等待采集
const AI_SAMPLE: [string, string | null, string][] = [
  ['Two Minute Papers', '@TwoMinutePapers', '论文解读'],
  ['Andrej Karpathy', '@AndrejKarpathy', '编程与开发'],
  ['Matt Wolfe', '@mreflow', '工具测评'],
  ['Matthew Berman', null, 'AI 资讯'],
  ['AI Explained', null, 'AI 资讯']
];

async function main() {
  // 分类
  let sort = 0;
  for (const [slug, name, children] of CATEGORIES) {
    const parent = await db.category.upsert({ where: { slug }, create: { slug, name, nameEn: CATEGORY_EN[slug], sort: sort++ }, update: { name, nameEn: CATEGORY_EN[slug] } });
    let cs = 0;
    for (const [cslug, cname] of children || []) {
      await db.category.upsert({ where: { slug: cslug }, create: { slug: cslug, name: cname, nameEn: CATEGORY_EN[cslug], parentId: parent.id, sort: cs++ }, update: { name: cname, nameEn: CATEGORY_EN[cslug], parentId: parent.id } });
    }
  }
  const cats = Object.fromEntries((await db.category.findMany()).map((c) => [c.slug, c.id]));

  // 国家
  for (const [i, [code, name]] of COUNTRIES.entries()) {
    await db.country.upsert({ where: { code }, create: { code, name, sort: i }, update: { name } });
  }

  // SEO 模板与邮件模板（已存在则不覆盖后台改过的内容）
  for (const [pageType, t] of Object.entries(SEO_TEMPLATE_DEFAULTS)) {
    await db.seoTemplate.upsert({ where: { pageType }, create: { pageType, title: t.title, description: t.description, noindex: !!t.noindex }, update: {} });
  }
  for (const t of EMAIL_TEMPLATE_DEFAULTS) {
    await db.emailTemplate.upsert({ where: { key: t.key }, create: t, update: {} });
  }

  // 管理员
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  if (email && password) {
    await db.user.upsert({
      where: { email },
      create: { email, passwordHash: await bcrypt.hash(password, 10), role: 'ADMIN', name: '管理员', emailVerifiedAt: new Date() },
      update: { role: 'ADMIN' }
    });
    console.log(`管理员账号：${email}`);
  }

  // 样例频道 + 一个快照（vidIQ 2026-12-13 所在周）
  const snapDate = new Date('2026-12-13T00:00:00Z');
  const wk = isoWeek(snapDate).key;
  const ws = weekStart(snapDate);
  for (const [title, handle, country, cat, subs, views] of SAMPLE) {
    const existing = await db.channel.findFirst({ where: { title } });
    if (existing) continue;
    const ch = await db.channel.create({
      data: {
        title,
        handle,
        countryCode: country,
        categoryId: cats[cat],
        subscriberCount: subs === null ? null : BigInt(subs),
        viewCount: views === null ? null : BigInt(views),
        source: 'seed',
        note: '样例数据：订阅数/总播放取自 vidIQ 2026-12-13',
        firstIndexedAt: snapDate
      }
    });
    await db.channelSnapshot.create({ data: { channelId: ch.id, week: wk, weekStart: ws, subscriberCount: ch.subscriberCount, viewCount: ch.viewCount } });
  }
  for (const [title, handle, sub] of AI_SAMPLE) {
    const existing = await db.channel.findFirst({ where: { title } });
    if (existing) continue;
    await db.channel.create({
      data: { title, handle, categoryId: cats['ai'], isAi: true, aiSubcategory: sub, source: 'seed', note: '样例数据：订阅数待采集', firstIndexedAt: snapDate }
    });
  }

  // 中文博主样例：只有名称、handle 与国家，订阅数等待采集补齐
  for (const [title, handle, country, cat] of CHINESE_SAMPLE) {
    const existing = await db.channel.findFirst({ where: { handle } });
    if (existing) continue;
    await db.channel.create({
      data: { title, handle, countryCode: country, categoryId: cats[cat], isChinese: true, language: 'zh', source: 'seed', note: '样例数据：订阅数待采集', firstIndexedAt: snapDate }
    });
  }

  // 全球排名
  const ranked = await db.channel.findMany({ where: { status: 'ACTIVE', subscriberCount: { not: null } }, orderBy: { subscriberCount: 'desc' }, select: { id: true } });
  for (const [i, r] of ranked.entries()) await db.channel.update({ where: { id: r.id }, data: { rankGlobal: i + 1 } });

  console.log('初始化完成');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
