import Link from 'next/link';
import { db } from '@/lib/db';
import { pageMeta } from '@/lib/seo';
import { fmtCount, fmtDate } from '@/lib/format';
import { latestWeekLabel, newMillion, topList } from '@/lib/lists';
import HomeHeroSearch from '@/components/HomeHeroSearch';
import HomeTabs from '@/components/HomeTabs';
import { AdSlot, ChannelAvatar, RankBadge } from '@/components/Bits';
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
  const num = (n: number) => n.toLocaleString(t.lang === 'en' ? 'en-US' : 'zh-CN');
  const [total, million, countryN, catTop, catSub, week, bySubs, byGrowth, byViews, nm, aiN, chineseN] = await Promise.all([
    db.channel.count({ where: { status: 'ACTIVE' } }),
    db.channel.count({ where: { status: 'ACTIVE', subscriberCount: { gte: 1_000_000n } } }),
    db.channel.groupBy({ by: ['countryCode'], where: { status: 'ACTIVE', countryCode: { not: null } } }).then((r) => r.length),
    db.category.count({ where: { parentId: null } }),
    db.category.count({ where: { parentId: { not: null } } }),
    latestWeekLabel(),
    topList({ subscriberCount: { not: null } }, 'subs', 10),
    topList({ weeklySubGrowth: { not: null } }, 'growth', 10),
    topList({ viewCount: { not: null } }, 'views', 10),
    newMillion(10),
    db.channel.count({ where: { status: 'ACTIVE', isAi: true, isAiGenerated: false } }),
    db.channel.count({ where: { status: 'ACTIVE', isChinese: true } })
  ]);

  const cats = await db.category.findMany({ where: { parentId: null }, orderBy: { sort: 'asc' }, include: { children: { select: { id: true } } } });
  const catCounts = await db.channel.groupBy({ by: ['categoryId'], where: { status: 'ACTIVE' }, _count: true });
  const countOf = (ids: number[]) => catCounts.filter((c) => c.categoryId !== null && ids.includes(c.categoryId)).reduce((s, c) => s + c._count, 0);

  const countryCounts = await db.channel.groupBy({ by: ['countryCode'], where: { status: 'ACTIVE' }, _count: true, orderBy: { _count: { countryCode: 'desc' } }, take: 9 });
  const countryNames = Object.fromEntries((await db.country.findMany()).map((c) => [c.code, c.name]));
  const top3 = bySubs.slice(0, 3);
  const maxSubs = Number(top3[0]?.subscriberCount || 1);

  return (
    <>
      <section className="hero">
        <svg className="deco" viewBox="0 0 1440 620" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <g stroke="#FFFFFF" strokeOpacity="0.07">
            <path d="M0 124H1440M0 248H1440M0 372H1440M0 496H1440M180 0V620M360 0V620M540 0V620M720 0V620M900 0V620M1080 0V620M1260 0V620" />
          </g>
          <circle cx="1130" cy="300" r="260" fill="#3347F0" />
          <circle cx="1130" cy="300" r="170" fill="#4257F5" />
          <circle cx="1310" cy="90" r="60" fill="#FF5A36" opacity="0.9" />
          <path d="M0 560 C 260 500, 420 610, 720 540 S 1200 470, 1440 540 L1440 620 L0 620 Z" fill="#1E31D4" />
        </svg>
        <div className="wrap hero-grid" style={{ position: 'relative', display: 'grid', gridTemplateColumns: 'minmax(0,1.05fr) minmax(0,.95fr)', gap: 48, alignItems: 'center', paddingTop: 64, paddingBottom: 120 }}>
          <div className="rise" style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
            <span className="live" style={{ alignSelf: 'flex-start', padding: '6px 14px', borderRadius: 999, background: 'rgba(255,255,255,.12)', border: '1px solid rgba(255,255,255,.22)', fontSize: 13 }}>
              {week.updated ? t('{week}数据已更新 · {date}', { week: week.label, date: fmtDate(week.updated) }) : t('{week}数据待首次采集', { week: week.label })}
            </span>
            <h1 className="hero-h1" style={{ margin: 0, fontSize: 52, lineHeight: 1.06, fontWeight: 800, letterSpacing: '-.03em' }}>
              {t('全球 YouTube 博主')}
              <br />
              {t('排名与增长，每周一更新')}
            </h1>
            <p style={{ margin: 0, fontSize: 17, lineHeight: 1.6, color: '#DCE0FF', maxWidth: 540 }}>{t('按国家、分类、订阅层级查询订阅 5 万以上的频道，追踪每周订阅与播放变化。')}</p>
            <HomeHeroSearch />
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, fontSize: 13 }}>
              <span style={{ color: '#C9CFFF' }}>{t('热门')}</span>
              {[['/ai', 'AI 博主'], ['/chinese', '中文博主'], ['/rank?cat=gaming', '游戏'], ['/rank?cat=music-kpop', 'K-pop'], ['/rank?cat=music-kids', '儿歌'], ['/rank?cat=tech-review', '科技测评']].map(([href, label]) => (
                <Link key={href} href={href} style={{ padding: '6px 13px', borderRadius: 999, background: 'rgba(255,255,255,.12)', border: '1px solid rgba(255,255,255,.22)', color: '#fff' }}>
                  {t(label)}
                </Link>
              ))}
            </div>
          </div>
          <div className="hero-pic" style={{ position: 'relative', height: 420 }}>
            <div className="float" style={{ position: 'absolute', top: 24, left: '8%', right: '4%' }}>
              <div className="card rise" style={{ padding: '20px 22px', border: 0, boxShadow: '0 30px 60px -24px rgba(8,14,80,.6)', color: '#0E1222', animationDelay: '.15s' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 14 }}>
                  <b>{t('订阅总榜 · 前 3')}</b>
                  <span className="mute" style={{ fontSize: 13 }}>{week.label}</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {top3.map((c, i) => (
                    <Link key={c.id} href={`/channel/${c.id}`} style={{ display: 'grid', gridTemplateColumns: '28px 38px minmax(0,1fr) auto', gap: 10, alignItems: 'center', color: '#0E1222' }}>
                      <RankBadge n={i + 1} />
                      <ChannelAvatar title={c.title} src={c.thumbnailUrl} />
                      <div>
                        <b style={{ fontSize: 14 }}>{c.title}</b>
                        <span style={{ display: 'block', height: 6, marginTop: 6, borderRadius: 3, background: '#EEF0F5' }}>
                          <span className="grow" style={{ display: 'block', height: '100%', width: `${Math.max(6, (Number(c.subscriberCount) / maxSubs) * 100)}%`, borderRadius: 3, background: '#2438E8', animationDelay: `${0.5 + i * 0.15}s` }} />
                        </span>
                      </div>
                      <b className="num">{fmtCount(c.subscriberCount, t.lang)}</b>
                    </Link>
                  ))}
                  {!top3.length && <span className="mute">{t('暂无数据')}</span>}
                </div>
              </div>
            </div>
            <div className="float" style={{ position: 'absolute', left: '8%', right: '4%', bottom: 0, display: 'flex', gap: 14, animationDelay: '-3s' }}>
              <Link href="/chinese" style={{ flex: 1, minWidth: 0, color: '#fff' }}>
                <div className="rise" style={{ padding: 18, borderRadius: 18, background: '#0E1222', boxShadow: '0 30px 60px -24px rgba(8,14,80,.6)', animationDelay: '.35s' }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: '#C5CAD8' }}>{t('专题 · {name}', { name: t('中文博主') })}</div>
                  <div style={{ fontSize: 28, fontWeight: 800, marginTop: 4 }}>{t('{n} 个', { n: num(chineseN) })}</div>
                  <div style={{ fontSize: 13, marginTop: 4 }}>{t('查看中文博主榜')} <span className="arrow">→</span></div>
                </div>
              </Link>
              <Link href="/ai" style={{ flex: 1, minWidth: 0, color: '#fff' }}>
                <div className="rise" style={{ padding: 18, borderRadius: 18, background: '#FF5A36', boxShadow: '0 30px 60px -24px rgba(120,20,0,.6)', animationDelay: '.5s' }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: '#FFE4DB' }}>{t('专题 · {name}', { name: t('AI 博主') })}</div>
                  <div style={{ fontSize: 28, fontWeight: 800, marginTop: 4 }}>{t('{n} 个', { n: num(aiN) })}</div>
                  <div style={{ fontSize: 13, marginTop: 4 }}>{t('查看 AI 博主榜')} <span className="arrow">→</span></div>
                </div>
              </Link>
            </div>
          </div>
        </div>
      </section>

      <div className="wrap" style={{ position: 'relative', marginTop: -60 }}>
        <div className="card rise grid-4" style={{ gap: 0, boxShadow: '0 20px 40px -24px rgba(14,18,34,.3)' }}>
          {[
            [t('收录频道'), num(total), t('订阅 ≥5 万')],
            [t('百万订阅频道'), num(million), t('订阅 ≥100 万')],
            [t('覆盖国家/地区'), String(countryN), t('另含"未知国家"')],
            [t('分类'), `${catTop} / ${catSub}`, t('一级 / 二级')]
          ].map(([a, b, c], i) => (
            <div key={a} style={{ padding: '22px 24px', borderLeft: i ? '1px solid #EEF0F4' : 0 }}>
              <div className="mute" style={{ fontSize: 13 }}>{a}</div>
              <div className="big">{b}</div>
              <div className="mute" style={{ fontSize: 12 }}>{c}</div>
            </div>
          ))}
        </div>
      </div>

      <main className="wrap" style={{ display: 'flex', flexDirection: 'column', gap: 56, paddingTop: 40 }}>
        <aside className="grid-3" aria-label={t('广告')}>
          <AdSlot name={t('首页推荐位 {n}', { n: 1 })} lang={t.lang} />
          <AdSlot name={t('首页推荐位 {n}', { n: 2 })} lang={t.lang} />
          <Link href="/pricing#ads" className="lift" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 4, padding: '18px 20px', borderRadius: 18, background: '#0E1222', color: '#fff' }}>
            <b style={{ fontSize: 16 }}>{t('在这里推广你的频道')}</b>
            <span style={{ fontSize: 13, color: '#C5CAD8' }}>{t('首页推荐位 · 按周售卖')} <span className="arrow">→</span></span>
          </Link>
        </aside>

        <HomeTabs week={week.label} lists={{ 订阅总榜: bySubs, 周增长榜: byGrowth, 新晋百万: nm, 播放总榜: byViews }} />

        <section style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div>
            <h2 className="h2">{t('按分类探索')}</h2>
            <p className="sub">{t('数字为该分类收录频道数')}</p>
          </div>
          <div className="grid-4" style={{ gap: 12 }}>
            <Link href="/ai" className="tile" style={{ background: '#0E1222', borderColor: '#0E1222', color: '#fff' }}>
              <span className="ic" style={{ background: '#FF5A36', color: '#fff' }}>AI</span>
              <span style={{ flex: 1 }}>
                <b style={{ display: 'block' }}>{t('AI 博主')}</b>
                <span style={{ fontSize: 12, color: '#C5CAD8' }}>{t('专题 · {n}', { n: num(aiN) })}</span>
              </span>
              <span className="arrow">→</span>
            </Link>
            <Link href="/chinese" className="tile" style={{ background: '#0E1222', borderColor: '#0E1222', color: '#fff' }}>
              <span className="ic" style={{ background: '#E0312B', color: '#fff' }}>{t.lang === 'en' ? 'ZH' : '中'}</span>
              <span style={{ flex: 1 }}>
                <b style={{ display: 'block' }}>{t('中文博主')}</b>
                <span style={{ fontSize: 12, color: '#C5CAD8' }}>{t('专题 · {n}', { n: num(chineseN) })}</span>
              </span>
              <span className="arrow">→</span>
            </Link>
            {cats.map((c, i) => (
              <Link key={c.id} href={`/rank?cat=${c.slug}`} className="tile">
                <span className="ic" style={{ background: TINTS[i % 8][0], color: TINTS[i % 8][1] }}>{categoryLabel(c, t.lang)[0]}</span>
                <span style={{ flex: 1 }}>
                  <b style={{ display: 'block' }}>{categoryLabel(c, t.lang)}</b>
                  <span className="mute" style={{ fontSize: 12 }}>{num(countOf([c.id, ...c.children.map((x) => x.id)]))}</span>
                </span>
              </Link>
            ))}
          </div>
        </section>

        <section style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
            <h2 className="h2">{t('按国家/地区探索')}</h2>
            <Link href="/distribution" style={{ fontWeight: 600 }}>{t('全部国家')} <span className="arrow">→</span></Link>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 12 }}>
            {countryCounts.map((c, i) => (
              <Link key={c.countryCode || 'unknown'} href={`/rank?country=${c.countryCode || 'unknown'}`} className="tile" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 8 }}>
                <span className="ic" style={{ width: 'auto', height: 24, padding: '0 8px', fontSize: 12, borderRadius: 7, background: TINTS[i % 8][0], color: TINTS[i % 8][1] }}>{c.countryCode || '??'}</span>
                <b>{c.countryCode ? countryLabel(c.countryCode, countryNames[c.countryCode], t.lang) : t('未知国家')}</b>
                <span className="mute" style={{ fontSize: 12 }}>{t('{n} 个频道', { n: num(c._count) })}</span>
              </Link>
            ))}
          </div>
        </section>

        <section className="card grid-3" style={{ gap: 0, overflow: 'hidden' }}>
          {[
            ['每周一采集', '用 YouTube Data API 拉取全部收录频道的订阅、播放、视频数，免费配额内完成'],
            ['计算增长', '与上周快照对比，得出周增长、4 周增长和排名；新跨过 5 万的频道自动入库'],
            ['发布榜单', '按国家、分类、订阅层级生成榜单，列表最多展示前 1,000 条，会员可导出']
          ].map(([title, d], i) => (
            <div key={title} style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 10, borderLeft: i ? '1px solid #EEF0F4' : 0 }}>
              <span style={{ width: 36, height: 36, borderRadius: '50%', background: '#EEF0FF', color: '#1D2DC0', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800 }}>{i + 1}</span>
              <b style={{ fontSize: 17 }}>{t(title)}</b>
              <span className="mute" style={{ fontSize: 14 }}>{t(d)}</span>
            </div>
          ))}
        </section>

        <section className="hero" style={{ borderRadius: 24, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 24, padding: '40px 44px' }}>
          <div style={{ position: 'relative', maxWidth: 620 }}>
            <h2 style={{ margin: 0, fontSize: 30, fontWeight: 800 }}>{t('你的频道还没被收录？')}</h2>
            <p style={{ margin: '10px 0 0', fontSize: 16, color: '#DCE0FF' }}>{t('订阅 5 万以上的频道提交后，下次周更自动收录；博主认领后可修改国家和分类。')}</p>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <Link href="/submit" style={{ padding: '12px 20px', borderRadius: 12, background: '#fff', color: '#1D2DC0', fontWeight: 600 }}>{t('提交收录')}</Link>
            <Link href="/submit?type=CLAIM" style={{ padding: '12px 20px', borderRadius: 12, background: 'rgba(255,255,255,.14)', border: '1px solid rgba(255,255,255,.3)', color: '#fff', fontWeight: 600 }}>{t('认领我的频道')}</Link>
          </div>
        </section>
      </main>
    </>
  );
}
