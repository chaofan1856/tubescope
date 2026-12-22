import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { cdb } from '@/lib/cache';
import { pageMeta } from '@/lib/seo';
import { getSeo } from '@/lib/settings';
import { getSession } from '@/lib/session';
import { latestWeekLabel } from '@/lib/lists';
import { fmtCount, fmtDate } from '@/lib/format';
import { moveScope, parseRankQuery, rankQueryToSearch } from '@/lib/rank';
import { MAX_ROWS, SORTS } from '@/lib/constants';
import { jsonForScript } from '@/lib/safe';
import { getT } from '@/lib/i18n/server';
import { parseBy, parseTopSeg, resolveSpec, topLabels, topPageData, topPath, topWhere, Resolved, TOP_INDEX_MIN } from '@/lib/top';
import PageHead from '@/components/PageHead';
import RankList from '@/components/RankList';
import AdSpot from '@/components/Ad';
import { localeOf } from '@/lib/i18n';
import { flagOf } from '@/lib/regions';

export const dynamic = 'force-dynamic';

type Props = { params: { seg: string[] }; searchParams: { by?: string | string[] } };

async function load(seg: string[]): Promise<Resolved | null> {
  const spec = parseTopSeg(seg);
  return spec ? resolveSpec(spec) : null;
}

export async function generateMetadata({ params, searchParams }: Props) {
  const r = await load(params.seg);
  if (!r) return {};
  const t = getT();
  const { place, topic } = topLabels(r, t.lang);
  const where = topWhere(r);
  const [week, agg] = await Promise.all([latestWeekLabel(), cdb.channel.aggregate({ where, _count: true, _sum: { subscriberCount: true } })]);
  return pageMeta(
    'top',
    { place, topic, week: week.label, n: agg._count.toLocaleString(localeOf(t.lang)), subs: agg._sum.subscriberCount ? fmtCount(agg._sum.subscriberCount, t.lang) : '—' },
    topPath(r.spec),
    { noindex: agg._count < TOP_INDEX_MIN || searchParams.by !== undefined }
  );
}

export default async function TopPage({ params, searchParams }: Props) {
  const by = parseBy(searchParams.by);
  const r = await load(params.seg);
  if (!r) notFound();
  const t = getT();
  const lang = t.lang;
  const loc = localeOf(lang);
  const [session, week, seo, data] = await Promise.all([getSession(), latestWeekLabel(), getSeo(), topPageData(r, lang, by)]);
  const { stats: s, lead, rows, growth, declineN, related } = data;
  if (s.n === 0) {
    // 有效的国家/分类但还没收录频道：给空状态（noindex），不返回 404，首页分类入口可能指向这里
    const L0 = topLabels(r, lang);
    return (
      <>
        <PageHead crumbs={<><Link href="/">{t('首页')}</Link> / <Link href="/top">{t('榜单大全')}</Link></>} title={t('{place}{topic} YouTube 博主排行榜', L0).replace(/\s{2,}/g, ' ').trim()} />
        <main className="wrap">
          <section className="card panel " style={{ alignItems: 'flex-start' }}>
            <p style={{ margin: 0, color: '#4A5163' }}>{t('这个榜单暂时还没有收录频道。')}</p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <Link href="/top" className="btn-line">{t('浏览其他榜单')}</Link>
              <Link href="/submit" className="btn-grad">{t('提交收录')}</Link>
            </div>
          </section>
        </main>
      </>
    );
  }
  const favs = session ? (await db.favorite.findMany({ where: { userId: session.uid }, select: { channelId: true } })).map((f) => f.channelId) : [];

  const L = topLabels(r, lang);
  const sp = (k: string, v?: Record<string, string | number>) => t(k, { ...L, ...v }).replace(/\s{2,}/g, ' ').trim();
  const h1 = sp('{place}{topic} YouTube 博主排行榜');
  const num = (n: number) => n.toLocaleString(loc);
  const top = lead.filter((x) => x.subscriberCount !== null);

  // 摘要：只写有数据支撑的句子
  const summary: string[] = [
    s.known
      ? sp('截至{week}，TubeScope 收录了 {n} 个{place}{topic}频道（订阅 5 万以上），合计订阅 {subs}。', { week: week.label, n: num(s.n), subs: fmtCount(s.subs, lang) })
      : sp('截至{week}，TubeScope 收录了 {n} 个{place}{topic}频道（订阅 5 万以上）。', { week: week.label, n: num(s.n) })
  ];
  if (top.length >= 3) summary.push(sp('订阅最多的是 {a}（{as}），其次是 {b} 和 {c}。', { a: top[0].title, as: fmtCount(top[0].subscriberCount, lang), b: top[1].title, c: top[2].title }));
  else if (top.length) summary.push(sp('订阅最多的是 {a}（{as}）。', { a: top[0].title, as: fmtCount(top[0].subscriberCount, lang) }));
  if (s.median !== null) summary.push(sp('订阅中位数为 {m}，其中 {k} 个频道超过 100 万订阅。', { m: fmtCount(s.median, lang), k: num(s.million) }));
  if (growth.length) summary.push(sp('本周涨粉最多的是 {g}，新增 {x} 订阅。', { g: growth[0].title, x: fmtCount(growth[0].weeklySubGrowth, lang) }));

  const faq: { q: string; a: string }[] = [];
  if (top.length) faq.push({ q: sp('{place}{topic}订阅最多的 YouTube 频道是哪个？'), a: sp('按{week}的数据，是 {a}，订阅 {as}。', { week: week.label, a: top[0].title, as: fmtCount(top[0].subscriberCount, lang) }) });
  faq.push({ q: sp('TubeScope 收录了多少个{place}{topic} YouTube 频道？'), a: sp('共 {n} 个订阅 5 万以上的频道，其中 {k} 个超过 100 万订阅。', { n: num(s.n), k: num(s.million) }) });
  if (growth.length) faq.push({ q: sp('本周{place}{topic}涨粉最快的 YouTube 频道是哪个？'), a: sp('{g}，本周新增 {x} 订阅。', { g: growth[0].title, x: fmtCount(growth[0].weeklySubGrowth, lang) }) });
  faq.push({ q: t('榜单多久更新一次？'), a: t('每天根据 YouTube Data API 的公开统计更新。订阅数为 YouTube 公开的 3 位有效数字值。') });

  const relTitle: Record<string, string> = {
    countries: sp('{topic}频道分布的国家'),
    sameCatOtherCountries: sp('其他国家的{cat}榜单'),
    sameCountryOtherCats: sp('{country}的其他分类榜单'),
    catsInCountry: sp('{country}各分类榜单'),
    otherCountries: t('其他国家榜单'),
    countriesInCat: sp('各国{cat}榜单'),
    otherCats: t('其他分类榜单')
  };

  // 面包屑：首页 / 榜单大全 / [国家] / 当前页
  const crumbs: { name: string; href: string }[] = [
    { name: t('首页'), href: '/' },
    { name: t('榜单大全'), href: '/top' }
  ];
  if (r.country && r.category) crumbs.push({ name: L.country, href: topPath({ country: r.country.code }) });
  crumbs.push({ name: h1, href: topPath(r.spec) });

  const qs = rankQueryToSearch({ country: r.country ? [r.country.code] : [], cat: r.category?.slug, lang: r.language || '', sort: by });
  const total = by === 'decline' ? declineN : s.n;
  // 没有增长数据的榜单不显示增长类标签，避免点进去全是空值
  const tabs = SORTS.filter((x) => x.key === 'subs' || x.key === 'views' || (x.key === 'decline' ? declineN > 0 : s.growthN > 0));
  const move = moveScope(parseRankQuery(Object.fromEntries(new URLSearchParams(qs))), !!r.category && !r.category.parentId);
  const path = topPath(r.spec);
  const rankHref = '/rank?' + qs;
  const base = seo.siteUrl.replace(/\/$/, '');
  const jsonLd = seo.jsonLd
    ? [
        { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: base + c.href })) },
        { '@context': 'https://schema.org', '@type': 'ItemList', name: h1, numberOfItems: rows.length, itemListElement: rows.map((x, i) => ({ '@type': 'ListItem', position: i + 1, name: x.title, url: `${base}/channel/${x.id}` })) },
        { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) }
      ]
    : null;

  const kpis: [string, string, string?][] = [
    [t('收录频道'), num(s.n), t('订阅 5 万以上')],
    [t('合计订阅'), s.known ? fmtCount(s.subs, lang) : '—', s.known < s.n ? t('{n} 个频道暂无订阅数据', { n: num(s.n - s.known) }) : undefined],
    [t('订阅中位数'), s.median === null ? '—' : fmtCount(s.median, lang)],
    [t('百万订阅频道'), num(s.million), s.n ? `${((s.million / s.n) * 100).toFixed(1)}%` : undefined]
  ];

  return (
    <>
      {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonForScript(jsonLd) }} />}
      <PageHead
        crumbs={crumbs.slice(0, -1).map((c, i) => (
          <span key={c.href}>
            {i > 0 && ' / '}
            <Link href={c.href}>{c.name}</Link>
          </span>
        ))}
        title={<>{r.country && <span className="h-flag" aria-hidden="true">{flagOf(r.country.code)}</span>}{h1}</>}
        sub={`${t('数据更新')} ${fmtDate(week.updated)} · ${t('{n} 个频道', { n: num(s.n) })}`}
      />
      <main className="wrap top-page">
        <section className="card top-sum">
          <p>{summary.join(t('@summary.join'))}</p>
          <div className="top-kpis">
            {kpis.map(([k, v, d]) => (
              <div key={k}><span>{k}</span><b className="num">{v}</b>{d && <small>{d}</small>}</div>
            ))}
          </div>
        </section>

        {related[0] && (
          <nav className="top-strip" aria-label={relTitle[related[0].title]}>
            <b>{relTitle[related[0].title]}</b>
            <div>
              {related[0].links.map((l) => (
                <Link key={l.href} href={l.href} prefetch={false}>{l.label} <i className="num">{num(l.n)}</i></Link>
              ))}
            </div>
          </nav>
        )}

        <section className="card" style={{ overflow: 'hidden' }}>
          <div className="top-tabs">
            <div role="navigation" aria-label={t('排序')}>
              {tabs.map((x) => (
                <Link key={x.key} href={x.key === 'subs' ? path : `${path}?by=${x.key}`} scroll={false} prefetch={false} rel={x.key === 'subs' ? undefined : 'nofollow'} className={x.key === by ? 'on' : ''} aria-current={x.key === by ? 'page' : undefined}>{t(x.label)}</Link>
              ))}
            </div>
            <Link href={rankHref} prefetch={false} className="more">{t('筛选与导出')} <span className="arrow" aria-hidden="true">→</span></Link>
          </div>
          <RankList key={qs} initial={rows} total={total} query={qs} favorites={favs} loggedIn={!!session} move={move} />
        </section>

        <AdSpot slot="top_banner" lang={lang} />

        <div className={related[1] ? 'dash-2' : ''}>
          <section className="card panel">
            <h2 className="h2">{t('常见问题')}</h2>
            <div className="faq">
              {faq.map((f) => (
                <details key={f.q} open>
                  <summary>{f.q}</summary>
                  <p>{f.a}</p>
                </details>
              ))}
            </div>
            <Link href="/methodology" prefetch={false} style={{ fontSize: 13 }}>{t('数据来源与统计方法')} <span className="arrow" aria-hidden="true">→</span></Link>
          </section>
          {related[1] && (
            <section className="card panel" style={{ alignSelf: 'start' }}>
              <h2 className="h2">{relTitle[related[1].title]}</h2>
              <div className="top-links">
                {related[1].links.map((l) => (
                  <Link key={l.href} href={l.href} prefetch={false}><span>{l.label}</span><b className="num">{num(l.n)}</b></Link>
                ))}
              </div>
            </section>
          )}
        </div>
      </main>
    </>
  );
}
