import Link from 'next/link';
import { jsonForScript } from '@/lib/safe';
import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { cdb } from '@/lib/cache';
import { pageMeta } from '@/lib/seo';
import { getSeo } from '@/lib/settings';
import { fmtCount, fmtDate, fmtGrowth, fmtPct, plain } from '@/lib/format';
import { listSelect, trendsFor } from '@/lib/rank';
import { getSession } from '@/lib/session';
import TrendChart from '@/components/TrendChart';
import ChannelActions from '@/components/ChannelActions';
import RankTable, { RankRow } from '@/components/RankTable';
import { ChannelAvatar } from '@/components/Bits';
import AdSpot from '@/components/Ad';
import EmbedBadge from '@/components/EmbedBadge';
import { flagOf } from '@/lib/regions';
import { milestone } from '@/lib/milestone';
import { getT } from '@/lib/i18n/server';
import { rankHeading } from '@/lib/top';
import { categoryLabel, countryLabel, localeOf, tidy } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

type Props = { params: { id: string } };

async function load(id: string) {
  return cdb.channel.findFirst({
    where: { OR: [{ id }, { youtubeId: id }], status: { in: ['ACTIVE', 'WATCH'] } },
    include: { country: true, category: { include: { parent: true } } }
  });
}

export async function generateMetadata({ params }: Props) {
  const c = await load(params.id);
  const t = getT();
  if (!c) return { title: t('频道不存在') };
  return pageMeta('channel', { channel: c.title, subscribers: fmtCount(c.subscriberCount, t.lang), country: c.countryCode ? countryLabel(c.countryCode, c.country?.name, t.lang) : t('未知国家'), category: categoryLabel(c.category, t.lang) }, `/channel/${c.id}`, { noindex: c.status !== 'ACTIVE' });
}

/** 在某个范围内按订阅数的排名 */
async function rankWithin(where: object, subs: bigint | null) {
  if (subs === null) return null;
  return (await cdb.channel.count({ where: { status: 'ACTIVE', subscriberCount: { gt: subs }, ...where } })) + 1;
}

export default async function ChannelPage({ params }: Props) {
  const t = getT();
  const lang = t.lang;
  const c = await load(params.id);
  if (!c) notFound();
  const num = (n: number) => n.toLocaleString(localeOf(lang));
  const countryName = c.countryCode ? countryLabel(c.countryCode, c.country?.name, lang) : '';
  const catName = categoryLabel(c.category, lang);
  const parentName = categoryLabel(c.category?.parent, lang);
  const [session, seo, snaps, days] = await Promise.all([
    getSession(),
    getSeo(),
    cdb.channelSnapshot.findMany({ where: { channelId: c.id }, orderBy: { weekStart: 'desc' }, take: 52 }).then((r) => [...r].reverse()),
    cdb.channelDaily.findMany({ where: { channelId: c.id }, orderBy: { day: 'desc' }, take: 15 })
  ]);
  const fav = session ? !!(await db.favorite.findUnique({ where: { userId_channelId: { userId: session.uid, channelId: c.id } } })) : false;
  // 观察池（未上榜）频道不显示排名：它们不在任何榜单里，按上榜频道算出的名次没有意义。
  // 分类排名包含子分类，和链接到的 /top/category 榜单范围一致
  const listed = c.status === 'ACTIVE';
  const cc = c.countryCode?.toLowerCase();
  // 每天采集后算好的名次优先；还没算过（新录入）时现查
  const topCat = c.category ? c.category.parent ?? c.category : null;
  const [rCountry, rCat, catTotal] = await Promise.all([
    listed && c.countryCode ? c.rankCountry ?? rankWithin({ countryCode: c.countryCode }, c.subscriberCount) : null,
    listed && topCat ? c.rankCategory ?? rankWithin({ category: { OR: [{ id: topCat.id }, { parentId: topCat.id }] } }, c.subscriberCount) : null,
    listed && topCat ? cdb.channel.count({ where: { status: 'ACTIVE', subscriberCount: { not: null }, category: { OR: [{ id: topCat.id }, { parentId: topCat.id }] } } }) : 0
  ]);
  // 同分类里订阅数低于本频道的占比；样本太少时没有意义
  const beat = rCat && catTotal >= 20 ? Math.floor(((catTotal - rCat) / catTotal) * 100) : null;
  const ms = listed ? milestone(c.subscriberCount, c.weeklySubGrowth) : null;

  type Rec = { k: string; subs: bigint | null; views: bigint | null };
  const history = (recs: Rec[], keep: number) =>
    recs.slice(0, keep).map((r, i) => {
      const p = recs[i + 1];
      return { ...r, dSubs: p && r.subs !== null && p.subs !== null ? r.subs - p.subs : null, dViews: p && r.views !== null && p.views !== null ? r.views - p.views : null };
    });
  const weekly = history([...snaps].reverse().map((x) => ({ k: x.week, subs: x.subscriberCount, views: x.viewCount })), 12);
  const daily = history(days.map((x) => ({ k: x.day.toISOString().slice(0, 10), subs: x.subscriberCount, views: x.viewCount })), 14);
  const tables = [
    { title: t('每日数据'), col: t('日期'), rows: daily },
    { title: t('每周数据'), col: t('周'), rows: weekly }
  ].filter((x) => x.rows.length > 1);
  const move = (n: number | null) => (n ? <i className={`mv ${n > 0 ? 'up' : 'dn'}`} title={t(n > 0 ? '名次较 7 天前上升 {n}' : '名次较 7 天前下降 {n}', { n: Math.abs(n) })}>{n > 0 ? '▲' : '▼'}{num(Math.abs(n))}</i> : null);
  const ranks = [
    { key: 'global', label: t('全球'), href: '/rank', n: c.rankGlobal, m: c.rankMove },
    ...(cc ? [{ key: 'country', label: `${flagOf(c.countryCode)} ${countryName}`, href: `/top/country/${cc}`, n: rCountry, m: c.rankMoveCountry }] : []),
    ...(topCat ? [{ key: 'category', label: categoryLabel(topCat, lang), href: `/top/category/${topCat.slug}`, n: rCat, m: c.rankMoveCategory }] : [])
  ];
  // 徽章接口只用已算好的名次
  const scopes = !listed ? [] : [
    ...(c.rankCategory && topCat ? [{ key: 'category', label: categoryLabel(topCat, lang) }] : []),
    ...(c.rankCountry ? [{ key: 'country', label: countryName }] : []),
    ...(c.rankGlobal ? [{ key: 'global', label: t('全球') }] : [])
  ];

  const similarRaw = await cdb.channel.findMany({
    where: { status: 'ACTIVE', id: { not: c.id }, categoryId: c.categoryId ?? undefined, ...(c.countryCode ? { countryCode: c.countryCode } : {}) },
    orderBy: { subscriberCount: { sort: 'desc', nulls: 'last' } },
    take: 6,
    select: listSelect
  });
  const tr = await trendsFor(similarRaw.map((s) => s.id));
  const similar = plain(similarRaw.map((s) => ({ ...s, trend: tr[s.id] || [] }))) as RankRow[];
  const points = snaps.map((s) => ({ week: s.week, subs: s.subscriberCount === null ? null : Number(s.subscriberCount), views: s.viewCount === null ? null : Number(s.viewCount) }));

  const siteBase = seo.siteUrl.replace(/\/$/, '');
  const stat = (label: string, value: string, hint?: React.ReactNode) => (
    <div className="ch-stat">
      <div className="mute" style={{ fontSize: 13 }}>{label}</div>
      <div className="big" style={{ fontSize: 26 }}>{value}</div>
      {hint && <div style={{ fontSize: 12 }}>{hint}</div>}
    </div>
  );

  // 面包屑指向长尾榜单页：榜单大全 / 国家 / 国家 × 分类（没有国家时用分类页）
  const crumbs: { name: string; href: string }[] = [{ name: t('榜单大全'), href: '/top' }];
  if (cc) crumbs.push({ name: countryName, href: `/top/country/${cc}` });
  if (c.category) crumbs.push({ name: catName, href: cc ? `/top/country/${cc}/${c.category.slug}` : `/top/category/${c.category.slug}` });

  const jsonLd = seo.jsonLd
    ? {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: t('首页'), item: `${siteBase}/` },
          ...crumbs.map((x, i) => ({ '@type': 'ListItem', position: i + 2, name: x.name, item: `${siteBase}${x.href}` })),
          { '@type': 'ListItem', position: crumbs.length + 2, name: c.title, item: `${siteBase}/channel/${c.id}` }
        ]
      }
    : null;

  return (
    <main className="wrap" style={{ display: 'flex', flexDirection: 'column', gap: 14, paddingTop: 18 }}>
      {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonForScript(jsonLd) }} />}
      <nav className="mute" style={{ fontSize: 13 }}>
        <Link href="/">{t('首页')}</Link>
        {crumbs.map((x) => (
          <span key={x.href}>
            {' / '}
            <Link href={x.href}>{x.name}</Link>
          </span>
        ))}{' '}
        / {c.title}
      </nav>

      <section className="card rise ch-head" style={{ padding: '16px 18px', display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center' }}>
        <ChannelAvatar title={c.title} src={c.thumbnailUrl} size={64} />
        <div style={{ flex: '1 1 320px', minWidth: 0 }}>
          <h1 className="h1" style={{ fontSize: 32 }}>{c.title}</h1>
          <p className="sub">
            {c.handle || '—'} · {countryName || t('未知国家')} · {c.category ? (c.category.parent ? `${parentName} › ${catName}` : catName) : t('未分类')}
            {c.claimedById && <> · <span style={{ color: '#0B8A43', fontWeight: 600 }}>✓ {t('博主已认领')}</span></>}
            {c.isAi && <> · <Link href="/ai">{t('AI 博主')}{c.aiSubcategory ? ` · ${t(c.aiSubcategory)}` : ''}</Link></>}
          </p>
          {c.description && <p style={{ margin: '10px 0 0', fontSize: 14, color: '#3A4152', maxWidth: 720, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{c.description}</p>}
        </div>
        <ChannelActions id={c.id} youtubeId={c.youtubeId} handle={c.handle} favorite={fav} loggedIn={!!session} claimed={!!c.claimedById} mine={!!session && c.claimedById === session.uid} />
      </section>

      <AdSpot slot="channel_top" lang={lang} />

      <section className="card rise grid-4" style={{ gap: 0, animationDelay: '.08s' }}>
        {stat(t('订阅数'), c.hiddenSubscriberCount ? t('已隐藏') : fmtCount(c.subscriberCount, lang), c.weeklySubGrowth !== null ? <span className={Number(c.weeklySubGrowth) >= 0 ? 'up' : 'dn'}>{t('本周 {n}（{pct}）', { n: fmtGrowth(c.weeklySubGrowth, lang), pct: fmtPct(c.weeklyGrowthRate) })}</span> : <span className="mute">{t('周增长需积累 7 天数据')}</span>)}
        {stat(t('总播放'), fmtCount(c.viewCount, lang), c.weeklyViewGrowth !== null ? <span className="mute">{t('本周 {n}', { n: fmtGrowth(c.weeklyViewGrowth, lang) })}</span> : null)}
        {stat(t('视频数'), c.videoCount === null ? '—' : num(c.videoCount), c.recentVideos !== null ? <span className="mute">{t('近 4 周发布 {n} 条', { n: c.recentVideos })}</span> : null)}
        {stat(t('4 周增长'), fmtGrowth(c.fourWeekSubGrowth, lang), <span className="mute">{t('收录于 {date}', { date: fmtDate(c.firstIndexedAt) })}</span>)}
      </section>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 300px', gap: 14 }} className="ch-grid">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>
          <section className="card" style={{ padding: '14px 18px' }}>
            <TrendChart points={points} />
          </section>
          {tables.map((x) => (
            <section key={x.title} className="card" style={{ overflow: 'hidden' }}>
              <h2 className="hist-t">{x.title}</h2>
              <div className="hub-scroll">
                <table className="hub-table">
                  <thead><tr><th>{x.col}</th><th className="r">{t('订阅数')}</th><th className="r">{t('变化')}</th><th className="r">{t('总播放')}</th><th className="r">{t('变化')}</th></tr></thead>
                  <tbody>
                    {x.rows.map((r) => (
                      <tr key={r.k}>
                        <td className="num">{r.k}</td>
                        <td className="r num">{fmtCount(r.subs, lang)}</td>
                        <td className={`r num ${r.dSubs ? (r.dSubs > 0 ? 'up' : 'dn') : 'mute'}`}>{fmtGrowth(r.dSubs, lang)}</td>
                        <td className="r num">{fmtCount(r.views, lang)}</td>
                        <td className={`r num ${r.dViews ? (r.dViews > 0 ? 'up' : 'dn') : 'mute'}`}>{fmtGrowth(r.dViews, lang)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
        </div>
        <aside style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <section className="card ch-side">
            <b>{t('排名')}</b>
            {ranks.map((r) => (
              <Link key={r.key} href={r.href} prefetch={false} className="rank-line">
                <span>{r.label}</span>
                <b className="num">{listed && r.n ? <>#{num(r.n)} {move(r.m)}</> : '—'}</b>
              </Link>
            ))}
            {beat !== null && beat > 0 && <p className="mute">{t('订阅数超过 {p}% 的同分类频道', { p: beat })}</p>}
          </section>
          {ms && (
            <section className="card ch-side">
              <b>{t('下一个里程碑')}</b>
              <div className="ms-row"><span className="num">{fmtCount(c.subscriberCount, lang)}</span><b className="num">{fmtCount(ms.next, lang)}</b></div>
              <div className="ms-bar" role="progressbar" aria-valuenow={ms.pct} aria-valuemin={0} aria-valuemax={100} aria-label={t('下一个里程碑')}><i style={{ width: `${ms.pct}%` }} /></div>
              <p className="mute">{ms.weeks ? t('还差 {n}，按本周速度约需 {w} 周', { n: fmtCount(ms.left, lang), w: num(ms.weeks) }) : t('还差 {n}', { n: fmtCount(ms.left, lang) })}</p>
            </section>
          )}
          {scopes.length > 0 && <EmbedBadge id={c.id} title={c.title} base={siteBase} scopes={scopes} />}
          <section className="card ch-side">
            <b style={{ fontSize: 14 }}>{t('数据说明')}</b>
            <p className="mute">
              {t('订阅数为 YouTube 公开的 3 位有效数字值。最近同步：{date}。', { date: fmtDate(c.lastSyncedAt) })}
              {c.source !== 'api' && ` ${t('部分字段由人工维护。')}`} <Link href="/methodology" prefetch={false}>{t('数据来源与统计方法')}</Link>
            </p>
          </section>
          <AdSpot slot="channel_side" lang={lang} />
        </aside>
      </div>

      {similar.length > 0 && (
        <section className="card rise" style={{ overflow: 'hidden' }}>
          <div style={{ padding: '12px 16px 8px' }}>
            <h2 className="h2">{t('同类频道')}</h2>
            <p className="sub">{lang === 'zh' ? tidy(t('@channel.similar', { country: countryName, category: catName })) : rankHeading(lang, countryName, catName)}</p>
          </div>
          <RankTable rows={similar} mode="compact" />
        </section>
      )}
      <AdSpot slot="channel_bottom" lang={lang} />
      <style>{`@media (max-width: 900px) { .ch-grid { grid-template-columns: minmax(0,1fr) !important; } }`}</style>
    </main>
  );
}
