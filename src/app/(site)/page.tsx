import Link from 'next/link';
import { cdb } from '@/lib/cache';
import { pageMeta } from '@/lib/seo';
import { fmtCount, fmtDate } from '@/lib/format';
import { latestWeekLabel, newMillion, topList } from '@/lib/lists';
import HomeHeroSearch from '@/components/HomeHeroSearch';
import HomeTabs from '@/components/HomeTabs';
import CountUp from '@/components/CountUp';
import AdSpot from '@/components/Ad';
import { getT } from '@/lib/i18n/server';
import { categoryLabel, countryLabel, localeOf } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  return pageMeta('home', {}, '/');
}

const TINTS = [
  ['#FFF0EB', '#B93413'], ['#EEF0FF', '#1D2DC0'], ['#E7F7EE', '#0B7A3B'], ['#FFF6DB', '#7A5200'],
  ['#F2ECFD', '#5B2EB8'], ['#E5F4FB', '#0A6A9E'], ['#FDE8F1', '#A8184F'], ['#F1F3F8', '#3A4152']
];

export default async function Home() {
  const t = getT();
  const loc = localeOf(t.lang);
  const num = (n: number) => n.toLocaleString(loc);
  const [total, million, countryN, catTop, catSub, week, bySubs, byGrowth, byViews, nm, aiN, chineseN] = await Promise.all([
    cdb.channel.count({ where: { status: 'ACTIVE' } }),
    cdb.channel.count({ where: { status: 'ACTIVE', subscriberCount: { gte: 1_000_000n } } }),
    cdb.channel.groupBy({ by: ['countryCode'], where: { status: 'ACTIVE', countryCode: { not: null } } }).then((r) => r.length),
    cdb.category.count({ where: { parentId: null } }),
    cdb.category.count({ where: { parentId: { not: null } } }),
    latestWeekLabel(),
    topList({ subscriberCount: { not: null } }, 'subs', 10),
    topList({ weeklySubGrowth: { not: null } }, 'growth', 10),
    topList({ viewCount: { not: null } }, 'views', 10),
    newMillion(10),
    cdb.channel.count({ where: { status: 'ACTIVE', isAi: true, isAiGenerated: false } }),
    cdb.channel.count({ where: { status: 'ACTIVE', isChinese: true } })
  ]);

  // 分类：一级 + 二级全部列出（按收录数降序），数字含子分类
  const allCats = await cdb.category.findMany({ orderBy: { sort: 'asc' }, include: { children: { select: { id: true } } } });
  const catCounts = await cdb.channel.groupBy({ by: ['categoryId'], where: { status: 'ACTIVE' }, _count: true });
  const countMap = new Map(catCounts.filter((c) => c.categoryId !== null).map((c) => [c.categoryId as number, c._count]));
  const catList = allCats
    .map((c) => ({ ...c, n: [c.id, ...c.children.map((x) => x.id)].reduce((s, id) => s + (countMap.get(id) || 0), 0) }))
    .filter((c) => c.n > 0)
    .sort((a, b) => b.n - a.n);

  // 国家：全部列出（按收录数降序）
  const countryCounts = await cdb.channel.groupBy({ by: ['countryCode'], where: { status: 'ACTIVE' }, _count: true, orderBy: { _count: { countryCode: 'desc' } } });
  const countryNames = Object.fromEntries((await cdb.country.findMany()).map((c) => [c.code, c.name]));
  const unknownN = countryCounts.find((c) => !c.countryCode)?._count ?? 0;
  const known = countryCounts.filter((c) => c.countryCode).sort((a, b) => b._count - a._count);

  const kpis: [string, React.ReactNode, string][] = [
    [t('收录频道'), <CountUp key="a" value={total} locale={loc} />, t('订阅 ≥5 万')],
    [t('百万订阅频道'), <CountUp key="b" value={million} locale={loc} />, t('订阅 ≥100 万')],
    [t('覆盖国家/地区'), <CountUp key="c" value={countryN} locale={loc} />, t('另含"未知国家"')],
    [t('分类'), `${catTop} / ${catSub}`, t('一级 / 二级')]
  ];

  return (
    <main className="wrap home" style={{ display: 'flex', flexDirection: 'column', gap: 20, paddingTop: 20 }}>
      {/* 首屏：白色卡片 + 搜索 + 指标 */}
      <section className="card hero-card rise">
        <span className="pill live">
          {week.updated ? t('{week}数据已更新 · {date}', { week: week.label, date: fmtDate(week.updated) }) : t('{week}数据待首次采集', { week: week.label })}
        </span>
        <h1 className="hero-title">
          {t('全球 YouTube 博主')} <span className="accent">{t('排名与增长，每日更新')}</span>
        </h1>
        <p className="hero-sub">{t('按国家、分类、订阅层级查询订阅 5 万以上的频道，追踪每周订阅与播放变化。')}</p>
        <div style={{ width: '100%', maxWidth: 680 }}>
          <HomeHeroSearch />
        </div>
        <div className="hot">
          <span>{t('热门')}</span>
          {[['/ai', 'AI 博主'], ['/chinese', '中文博主'], ['/rank?cat=gaming', '游戏'], ['/rank?cat=music-kpop', 'K-pop'], ['/rank?cat=music-kids', '儿歌'], ['/rank?cat=tech-review', '科技测评']].map(([href, label]) => (
            <Link key={href} href={href} className="chip">
              {t(label)}
            </Link>
          ))}
        </div>
        <div className="kpis">
          {kpis.map(([k, v, d]) => (
            <div key={k} className="kpi">
              <span className="k">{k}</span>
              <b className="v num">{v}</b>
              <span className="d">{d}</span>
            </div>
          ))}
        </div>
      </section>

      <aside className="grid-3" aria-label={t('广告')}>
        <AdSpot slot="home_1" lang={t.lang} />
        <AdSpot slot="home_2" lang={t.lang} />
        <Link href="/advertise" className="card promo-card">
          <b>{t('在这里推广你的频道')}</b>
          <span>
            {t('首页推荐位 · 按周售卖')} <span className="arrow">→</span>
          </span>
        </Link>
      </aside>

      <HomeTabs week={week.label} lists={{ 订阅总榜: bySubs, 周增长榜: byGrowth, 新晋百万: nm, 播放总榜: byViews }} />

      {/* 按分类：紧凑网格，名称 + 收录数 */}
      <section className="card sec">
        <div className="sec-h">
          <div>
            <h2 className="h2">{t('按分类探索')}</h2>
            <p className="sub">{t('数字为该分类收录频道数')}</p>
          </div>
          <span className="count">{catList.length + 2}</span>
        </div>
        <div className="cell-grid cats">
          <Link href="/ai" className="cell">
            <span className="cell-ic" style={{ background: '#FFF1E8', color: '#C2410C' }}>AI</span>
            <span className="cell-t">{t('AI 博主')}</span>
            <span className="cell-n">{fmtCount(aiN, t.lang)}</span>
          </Link>
          <Link href="/chinese" className="cell">
            <span className="cell-ic" style={{ background: '#FEECEC', color: '#B91C1C' }}>{t.lang === 'zh' ? '中' : 'ZH'}</span>
            <span className="cell-t">{t('中文博主')}</span>
            <span className="cell-n">{fmtCount(chineseN, t.lang)}</span>
          </Link>
          {catList.map((c, i) => {
            const name = categoryLabel(c, t.lang);
            return (
              <Link prefetch={false} key={c.id} href={`/top/category/${c.slug}`} className={c.parentId ? 'cell sub-cat' : 'cell'} title={name}>
                <span className="cell-ic" style={{ background: TINTS[i % 8][0], color: TINTS[i % 8][1] }}>{Array.from(name)[0]}</span>
                <span className="cell-t">{name}</span>
                <span className="cell-n">{fmtCount(c.n, t.lang)}</span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 按国家：全部国家，国旗 + 名称 + 收录数 */}
      <section className="card sec">
        <div className="sec-h">
          <div>
            <h2 className="h2">{t('按国家/地区探索')}</h2>
            <p className="sub">{t('{n} 个频道', { n: num(total) })}</p>
          </div>
          <Link href="/distribution" className="more">
            {t('全部国家')} <span className="arrow">→</span>
          </Link>
        </div>
        <div className="cell-grid countries">
          {known.map((c) => {
            const name = countryLabel(c.countryCode, countryNames[c.countryCode!], t.lang);
            return (
              <Link prefetch={false} key={c.countryCode} href={`/top/country/${c.countryCode!.toLowerCase()}`} className="cell" title={name}>
                <span className="flag" aria-hidden="true">{flag(c.countryCode!)}</span>
                <span className="cell-t">{name}</span>
                <span className="cell-n">{fmtCount(c._count, t.lang)}</span>
              </Link>
            );
          })}
          {unknownN > 0 && (
            <Link href="/rank?country=unknown" className="cell">
              <span className="flag" aria-hidden="true">🌐</span>
              <span className="cell-t">{t('未知国家')}</span>
              <span className="cell-n">{fmtCount(unknownN, t.lang)}</span>
            </Link>
          )}
        </div>
      </section>

      <section className="card cta-card">
        <div style={{ maxWidth: 640 }}>
          <h2 className="h2">{t('你的频道还没被收录？')}</h2>
          <p className="sub">{t('订阅 5 万以上的频道提交后，下次每日更新自动收录；博主认领后可修改国家和分类。')}</p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Link href="/submit" className="btn-solid">{t('提交收录')}</Link>
          <Link href="/submit?type=CLAIM" className="btn-line">{t('认领我的频道')}</Link>
        </div>
      </section>
    </main>
  );
}

/** ISO 国家代码 → 国旗 emoji（不支持的系统会显示两个字母） */
function flag(code: string) {
  return /^[A-Za-z]{2}$/.test(code) ? String.fromCodePoint(...Array.from(code.toUpperCase()).map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65)) : '🌐';
}
