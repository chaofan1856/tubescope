import Link from 'next/link';
import { cdb } from '@/lib/cache';
import { pageMeta } from '@/lib/seo';
import { fmtCount, fmtDate } from '@/lib/format';
import { latestWeekLabel, newMillion, topList } from '@/lib/lists';
import HomeHeroSearch from '@/components/HomeHeroSearch';
import HomeTabs from '@/components/HomeTabs';
import CountUp from '@/components/CountUp';
import { ChannelAvatar, RankBadge } from '@/components/Bits';
import AdSpot from '@/components/Ad';
import { getT } from '@/lib/i18n/server';
import { categoryLabel, countryLabel } from '@/lib/i18n';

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
  const loc = t.lang === 'en' ? 'en-US' : 'zh-CN';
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

  const cats = await cdb.category.findMany({ where: { parentId: null }, orderBy: { sort: 'asc' }, include: { children: { select: { id: true } } } });
  const catCounts = await cdb.channel.groupBy({ by: ['categoryId'], where: { status: 'ACTIVE' }, _count: true });
  const countOf = (ids: number[]) => catCounts.filter((c) => c.categoryId !== null && ids.includes(c.categoryId)).reduce((s, c) => s + c._count, 0);

  const countryCounts = await cdb.channel.groupBy({ by: ['countryCode'], where: { status: 'ACTIVE' }, _count: true, orderBy: { _count: { countryCode: 'desc' } }, take: 9 });
  const countryNames = Object.fromEntries((await cdb.country.findMany()).map((c) => [c.code, c.name]));
  const top3 = bySubs.slice(0, 3);
  const maxSubs = Number(top3[0]?.subscriberCount || 1);

  return (
    <>
      <section className="hero">
        <div className="wrap hero-grid" style={{ position: 'relative', display: 'grid', gridTemplateColumns: 'minmax(0,1.05fr) minmax(0,.95fr)', gap: 56, alignItems: 'center', paddingTop: 72, paddingBottom: 48 }}>
          <div className="rise" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
            <span className="eyebrow live">
              {week.updated ? t('{week}数据已更新 · {date}', { week: week.label, date: fmtDate(week.updated) }) : t('{week}数据待首次采集', { week: week.label })}
            </span>
            <h1 className="hero-h1" style={{ margin: 0, fontSize: 52, lineHeight: 1.06, fontWeight: 800, letterSpacing: '-.035em' }}>
              {t('全球 YouTube 博主')}
              <br />
              <span className="grad-text">{t('排名与增长，每周一更新')}</span>
            </h1>
            <p style={{ margin: 0, fontSize: 17, lineHeight: 1.65, color: '#B7BDD3', maxWidth: 540 }}>{t('按国家、分类、订阅层级查询订阅 5 万以上的频道，追踪每周订阅与播放变化。')}</p>
            <HomeHeroSearch />
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, fontSize: 13 }}>
              <span style={{ color: '#8E95AE' }}>{t('热门')}</span>
              {[['/ai', 'AI 博主'], ['/chinese', '中文博主'], ['/rank?cat=gaming', '游戏'], ['/rank?cat=music-kpop', 'K-pop'], ['/rank?cat=music-kids', '儿歌'], ['/rank?cat=tech-review', '科技测评']].map(([href, label]) => (
                <Link key={href} href={href} className="chip">
                  {t(label)}
                </Link>
              ))}
            </div>
          </div>
          <div className="hero-pic" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="glass float rise" style={{ padding: '20px 22px', animationDelay: '.15s' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
                <b>{t('订阅总榜 · 前 3')}</b>
                <span style={{ fontSize: 13, color: '#8E95AE' }}>{week.label}</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {top3.map((c, i) => (
                  <Link key={c.id} href={`/channel/${c.id}`} style={{ display: 'grid', gridTemplateColumns: '28px 38px minmax(0,1fr) auto', gap: 12, alignItems: 'center', color: '#fff' }}>
                    <RankBadge n={i + 1} />
                    <ChannelAvatar title={c.title} src={c.thumbnailUrl} />
                    <div style={{ minWidth: 0 }}>
                      <b style={{ fontSize: 14, display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.title}</b>
                      <span style={{ display: 'block', height: 6, marginTop: 7, borderRadius: 3, background: 'rgba(255,255,255,.1)' }}>
                        <span className="grow" style={{ display: 'block', height: '100%', width: `${Math.max(6, (Number(c.subscriberCount) / maxSubs) * 100)}%`, borderRadius: 3, background: 'var(--grad)', boxShadow: '0 0 12px rgba(166,107,255,.7)', animationDelay: `${0.5 + i * 0.15}s` }} />
                      </span>
                    </div>
                    <b className="num">{fmtCount(c.subscriberCount, t.lang)}</b>
                  </Link>
                ))}
                {!top3.length && <span style={{ color: '#8E95AE' }}>{t('暂无数据')}</span>}
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              {[
                ['/ai', 'AI 博主', aiN, '查看 AI 博主榜', 'linear-gradient(135deg,#FF8A3D,#FF5C8A)', 'AI'],
                ['/chinese', '中文博主', chineseN, '查看中文博主榜', 'linear-gradient(135deg,#E6303C,#FFB800)', t.lang === 'en' ? 'ZH' : '中']
              ].map(([href, name, n, cta, bg, ic], i) => (
                <Link key={href as string} href={href as string} className="glass lift rise" style={{ padding: 18, color: '#fff', animationDelay: `${0.3 + i * 0.12}s` }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, color: '#C8CDE0' }}>
                    <span className="nav-ic" style={{ width: 30, height: 30, fontSize: 13, fontWeight: 800, borderRadius: 9, background: bg as string }}>{ic}</span>
                    {t('专题 · {name}', { name: t(name as string) })}
                  </span>
                  <div style={{ fontSize: 30, fontWeight: 800, marginTop: 10 }}>
                    <CountUp value={n as number} locale={loc} />
                  </div>
                  <div style={{ fontSize: 13, marginTop: 2, color: '#C8CDE0' }}>
                    {t(cta as string)} <span className="arrow">→</span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
        <div className="wrap" style={{ position: 'relative', paddingBottom: 40 }}>
          <div className="glass stat-strip rise" style={{ animationDelay: '.25s' }}>
            {[
              [t('收录频道'), total, t('订阅 ≥5 万')],
              [t('百万订阅频道'), million, t('订阅 ≥100 万')],
              [t('覆盖国家/地区'), countryN, t('另含"未知国家"')],
              [t('分类'), null, t('一级 / 二级')]
            ].map(([a, b, c]) => (
              <div key={a as string}>
                <div className="k">{a}</div>
                <div className="v">{b === null ? `${catTop} / ${catSub}` : <CountUp value={b as number} locale={loc} />}</div>
                <div className="d">{c}</div>
              </div>
            ))}
          </div>
        </div>
        {bySubs.length > 0 && (
          <div className="ticker" aria-hidden="true">
            <div className="ticker-track">
              {[...bySubs, ...bySubs].map((c, i) => (
                <Link key={i} href={`/channel/${c.id}`} tabIndex={-1}>
                  <span className="n">#{(i % bySubs.length) + 1}</span>
                  <ChannelAvatar title={c.title} src={c.thumbnailUrl} size={22} />
                  {c.title}
                  <b className="num" style={{ color: '#fff' }}>{fmtCount(c.subscriberCount, t.lang)}</b>
                </Link>
              ))}
            </div>
          </div>
        )}
      </section>

      <main className="wrap" style={{ display: 'flex', flexDirection: 'column', gap: 64, paddingTop: 48 }}>
        <aside className="grid-3" aria-label={t('广告')}>
          <AdSpot slot="home_1" lang={t.lang} />
          <AdSpot slot="home_2" lang={t.lang} />
          <Link href="/advertise" className="lift hero" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 4, padding: '18px 20px', borderRadius: 18, color: '#fff' }}>
            <b style={{ fontSize: 16 }}>{t('在这里推广你的频道')}</b>
            <span style={{ fontSize: 13, color: '#C5CAD8' }}>{t('首页推荐位 · 按周售卖')} <span className="arrow">→</span></span>
          </Link>
        </aside>

        <HomeTabs week={week.label} lists={{ 订阅总榜: bySubs, 周增长榜: byGrowth, 新晋百万: nm, 播放总榜: byViews }} />

        <section className="reveal" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="sec-head">
            <div>
              <h2 className="h2">{t('按分类探索')}</h2>
              <p className="sub">{t('数字为该分类收录频道数')}</p>
            </div>
          </div>
          <div className="grid-4" style={{ gap: 12 }}>
            <Link href="/ai" className="tile" style={{ background: 'var(--night)', borderColor: 'var(--night)', color: '#fff' }}>
              <span className="ic" style={{ background: 'linear-gradient(135deg,#FF8A3D,#FF5C8A)', color: '#fff' }}>AI</span>
              <span style={{ flex: 1 }}>
                <b style={{ display: 'block' }}>{t('AI 博主')}</b>
                <span style={{ fontSize: 12, color: '#C5CAD8' }}>{t('专题 · {n}', { n: num(aiN) })}</span>
              </span>
              <span className="arrow">→</span>
            </Link>
            <Link href="/chinese" className="tile" style={{ background: 'var(--night)', borderColor: 'var(--night)', color: '#fff' }}>
              <span className="ic" style={{ background: 'linear-gradient(135deg,#E6303C,#FFB800)', color: '#fff' }}>{t.lang === 'en' ? 'ZH' : '中'}</span>
              <span style={{ flex: 1 }}>
                <b style={{ display: 'block' }}>{t('中文博主')}</b>
                <span style={{ fontSize: 12, color: '#C5CAD8' }}>{t('专题 · {n}', { n: num(chineseN) })}</span>
              </span>
              <span className="arrow">→</span>
            </Link>
            {cats.map((c, i) => (
              <Link key={c.id} href={`/top/category/${c.slug}`} className="tile">
                <span className="ic" style={{ background: TINTS[i % 8][0], color: TINTS[i % 8][1] }}>{categoryLabel(c, t.lang)[0]}</span>
                <span style={{ flex: 1 }}>
                  <b style={{ display: 'block' }}>{categoryLabel(c, t.lang)}</b>
                  <span className="mute" style={{ fontSize: 12 }}>{num(countOf([c.id, ...c.children.map((x) => x.id)]))}</span>
                </span>
              </Link>
            ))}
          </div>
        </section>

        <section className="reveal" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="sec-head">
            <h2 className="h2">{t('按国家/地区探索')}</h2>
            <Link href="/distribution" style={{ fontWeight: 600 }}>{t('全部国家')} <span className="arrow">→</span></Link>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 12 }}>
            {countryCounts.map((c, i) => (
              <Link key={c.countryCode || 'unknown'} href={c.countryCode ? `/top/country/${c.countryCode.toLowerCase()}` : '/rank?country=unknown'} className="tile" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 8 }}>
                <span className="ic" style={{ width: 'auto', height: 24, padding: '0 8px', fontSize: 12, borderRadius: 7, background: TINTS[i % 8][0], color: TINTS[i % 8][1] }}>{c.countryCode || '??'}</span>
                <b>{c.countryCode ? countryLabel(c.countryCode, countryNames[c.countryCode], t.lang) : t('未知国家')}</b>
                <span className="mute" style={{ fontSize: 12 }}>{t('{n} 个频道', { n: num(c._count) })}</span>
              </Link>
            ))}
          </div>
        </section>

        <section className="card grid-3 reveal" style={{ gap: 0, overflow: 'hidden' }}>
          {[
            ['每周一采集', '用 YouTube Data API 拉取全部收录频道的订阅、播放、视频数，免费配额内完成'],
            ['计算增长', '与上周快照对比，得出周增长、4 周增长和排名；新跨过 5 万的频道自动入库'],
            ['发布榜单', '按国家、分类、订阅层级生成榜单，列表一次最多展示 1,000 条，免费导出']
          ].map(([title, d], i) => (
            <div key={title} style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 10, borderLeft: i ? '1px solid #EEF0F4' : 0 }}>
              <span style={{ width: 36, height: 36, borderRadius: '50%', background: 'var(--grad)', color: '#fff', boxShadow: '0 8px 20px -8px rgba(166,107,255,.8)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800 }}>{i + 1}</span>
              <b style={{ fontSize: 17 }}>{t(title)}</b>
              <span className="mute" style={{ fontSize: 14 }}>{t(d)}</span>
            </div>
          ))}
        </section>

        <section className="hero reveal" style={{ borderRadius: 28, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 24, padding: '40px 44px' }}>
          <div style={{ position: 'relative', maxWidth: 620 }}>
            <h2 style={{ margin: 0, fontSize: 30, fontWeight: 800 }}>{t('你的频道还没被收录？')}</h2>
            <p style={{ margin: '10px 0 0', fontSize: 16, color: '#B7BDD3' }}>{t('订阅 5 万以上的频道提交后，下次周更自动收录；博主认领后可修改国家和分类。')}</p>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <Link href="/submit" className="btn-grad">{t('提交收录')}</Link>
            <Link href="/submit?type=CLAIM" className="btn-ghost">{t('认领我的频道')}</Link>
          </div>
        </section>
      </main>
    </>
  );
}
