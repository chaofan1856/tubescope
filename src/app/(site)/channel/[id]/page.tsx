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
import { getT } from '@/lib/i18n/server';
import { rankHeading } from '@/lib/top';
import { categoryLabel, countryLabel, localeOf, tidy } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

type Props = { params: { id: string } };

async function load(id: string) {
  return cdb.channel.findFirst({
    where: { OR: [{ id }, { youtubeId: id }], status: { in: ['ACTIVE', 'WATCH'] } },
    include: { country: true, category: { include: { parent: true, children: { select: { id: true } } } } }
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
  const [session, seo, snaps] = await Promise.all([
    getSession(),
    getSeo(),
    cdb.channelSnapshot.findMany({ where: { channelId: c.id }, orderBy: { weekStart: 'desc' }, take: 52 }).then((r) => [...r].reverse())
  ]);
  const fav = session ? !!(await db.favorite.findUnique({ where: { userId_channelId: { userId: session.uid, channelId: c.id } } })) : false;
  // 观察池（未上榜）频道不显示排名：它们不在任何榜单里，按上榜频道算出的名次没有意义。
  // 分类排名包含子分类，和链接到的 /top/category 榜单范围一致
  const listed = c.status === 'ACTIVE';
  const catIds = c.category ? [c.category.id, ...c.category.children.map((x) => x.id)] : [];
  const [rCountry, rCat] = await Promise.all([
    listed && c.countryCode ? rankWithin({ countryCode: c.countryCode }, c.subscriberCount) : null,
    listed && catIds.length ? rankWithin({ categoryId: { in: catIds } }, c.subscriberCount) : null
  ]);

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
    <div style={{ padding: '18px 20px' }}>
      <div className="mute" style={{ fontSize: 13 }}>{label}</div>
      <div className="big" style={{ fontSize: 26 }}>{value}</div>
      {hint && <div style={{ fontSize: 12 }}>{hint}</div>}
    </div>
  );

  // 面包屑指向长尾榜单页：榜单大全 / 国家 / 国家 × 分类（没有国家时用分类页）
  const cc = c.countryCode?.toLowerCase();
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
    <main className="wrap" style={{ display: 'flex', flexDirection: 'column', gap: 20, paddingTop: 28 }}>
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

      <section className="card rise ch-head" style={{ padding: 24, display: 'flex', flexWrap: 'wrap', gap: 20, alignItems: 'center' }}>
        <ChannelAvatar title={c.title} src={c.thumbnailUrl} size={84} />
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
        {stat(t('订阅数'), c.hiddenSubscriberCount ? t('已隐藏') : fmtCount(c.subscriberCount, lang), c.weeklySubGrowth !== null ? <span className={Number(c.weeklySubGrowth) >= 0 ? 'up' : 'dn'}>{t('本周 {n}（{pct}）', { n: fmtGrowth(c.weeklySubGrowth, lang), pct: fmtPct(c.weeklyGrowthRate) })}</span> : <span className="mute">{t('周增长待下次周更')}</span>)}
        {stat(t('总播放'), fmtCount(c.viewCount, lang), c.weeklyViewGrowth !== null ? <span className="mute">{t('本周 {n}', { n: fmtGrowth(c.weeklyViewGrowth, lang) })}</span> : null)}
        {stat(t('视频数'), c.videoCount === null ? '—' : num(c.videoCount), c.recentVideos !== null ? <span className="mute">{t('近 4 周发布 {n} 条', { n: c.recentVideos })}</span> : null)}
        {stat(t('4 周增长'), fmtGrowth(c.fourWeekSubGrowth, lang), <span className="mute">{t('收录于 {date}', { date: fmtDate(c.firstIndexedAt) })}</span>)}
      </section>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 320px', gap: 20 }} className="ch-grid">
        <section className="card rise" style={{ padding: 24, animationDelay: '.12s' }}>
          <TrendChart points={points} />
        </section>
        <aside style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <section className="card" style={{ padding: 20 }}>
            <b>{t('排名')}</b>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 12, fontSize: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><span className="mute">{t('全球')}</span><b className="num">{c.rankGlobal ? `#${num(c.rankGlobal)}` : '—'}</b></div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><span className="mute">{cc ? <Link href={`/top/country/${cc}`}>{countryName}</Link> : t('国家')}</span><b className="num">{rCountry ? `#${num(rCountry)}` : '—'}</b></div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><span className="mute">{c.category ? <Link href={`/top/category/${c.category.slug}`}>{catName}</Link> : t('分类')}</span><b className="num">{rCat ? `#${num(rCat)}` : '—'}</b></div>
            </div>
          </section>
          <section className="card" style={{ padding: 20, fontSize: 13 }}>
            <b style={{ fontSize: 14 }}>{t('数据说明')}</b>
            <p className="mute" style={{ margin: '8px 0 0', lineHeight: 1.7 }}>
              {t('订阅数为 YouTube 公开的 3 位有效数字值。最近同步：{date}。', { date: fmtDate(c.lastSyncedAt) })}
              {c.source !== 'api' && ` ${t('部分字段由人工维护。')}`}
            </p>
          </section>
          <AdSpot slot="channel_side" lang={lang} />
        </aside>
      </div>

      {similar.length > 0 && (
        <section className="card rise" style={{ overflow: 'hidden' }}>
          <div style={{ padding: '20px 24px 12px' }}>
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
