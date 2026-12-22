import Link from 'next/link';
import { cdb } from '@/lib/cache';
import { pageMeta } from '@/lib/seo';
import { getSeo } from '@/lib/settings';
import { getT } from '@/lib/i18n/server';
import { categoryLabel, countryLabel, localeOf } from '@/lib/i18n';
import { fmtCount, fmtDate, fmtGrowth } from '@/lib/format';
import { hubData } from '@/lib/hub';
import { latestWeekLabel, newMillion, topList } from '@/lib/lists';
import { flagOf, regionOf } from '@/lib/regions';
import { jsonForScript } from '@/lib/safe';
import { languageLabel } from '@/lib/top';
import { ChannelAvatar } from '@/components/Bits';
import HubExplorer, { HubRow } from '@/components/HubExplorer';
import PageHead from '@/components/PageHead';
import type { RankRow } from '@/components/RankTable';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  return pageMeta('topIndex', {}, '/top');
}

const MATRIX_COUNTRIES = 12;

export default async function TopIndexPage() {
  const t = getT();
  const lang = t.lang;
  const loc = localeOf(lang);
  const num = (n: number) => n.toLocaleString(loc);
  const [hub, week, seo, total, bySubs, byGrowth, byRate, byViews, nm, near, decline, ai, zh] = await Promise.all([
    hubData(),
    latestWeekLabel(),
    getSeo(),
    cdb.channel.count({ where: { status: 'ACTIVE' } }),
    topList({ subscriberCount: { not: null } }, 'subs', 3),
    topList({ weeklySubGrowth: { gt: 0 } }, 'growth', 3),
    topList({ weeklyGrowthRate: { gt: 0 } }, 'rate', 3),
    topList({ viewCount: { not: null } }, 'views', 3),
    newMillion(3),
    topList({ subscriberCount: { gte: 900_000n, lt: 1_000_000n } }, 'subs', 3),
    topList({ weeklySubGrowth: { lt: 0 } }, 'decline', 3),
    topList({ isAi: true, isAiGenerated: false }, 'subs', 3),
    topList({ isChinese: true }, 'subs', 3)
  ]);
  const { ix } = hub;
  const lead = (m: Map<string, { id: string; title: string; thumb: string | null }>, k: string) => {
    const x = m.get(k);
    return x ? { id: x.id, title: x.title, thumb: x.thumb } : null;
  };
  const countries: HubRow[] = ix.countries.map((c) => ({
    key: c.code, href: c.href, label: countryLabel(c.code, c.name, lang), icon: flagOf(c.code), region: regionOf(c.code), n: c.n,
    subs: hub.country.get(c.code)?.subs ?? 0, million: hub.country.get(c.code)?.million ?? 0, growth: hub.country.get(c.code)?.growth ?? null, lead: lead(hub.countryLead, c.code)
  }));
  const languages: HubRow[] = ix.languages.map((l) => ({
    key: l.key, href: l.href, label: languageLabel(l.key, lang), n: l.n,
    subs: hub.lang.get(l.key)?.subs ?? 0, million: hub.lang.get(l.key)?.million ?? 0, growth: hub.lang.get(l.key)?.growth ?? null, lead: lead(hub.langLead, l.key)
  }));
  const tops = ix.categories.filter((c) => !c.parentId).sort((a, b) => b.n - a.n);
  const boards = ix.countries.length + ix.categories.length + ix.languages.length + ix.combos.length;

  // 国家 × 分类矩阵：频道最多的国家 × 全部一级分类
  const mc = ix.countries.slice(0, MATRIX_COUNTRIES);
  const cell = new Map(ix.combos.map((x) => [`${x.code}|${x.cat.id}`, x]));
  const maxCell = Math.max(1, ...mc.flatMap((c) => tops.map((k) => cell.get(`${c.code}|${k.id}`)?.n ?? 0)));

  const subsOf = (r: RankRow) => fmtCount(r.subscriberCount, lang);
  const featured: { title: string; href: string; rows: RankRow[]; value: (r: RankRow) => string; up?: boolean }[] = [
    { title: t('订阅总榜'), href: '/rank', rows: bySubs, value: subsOf },
    { title: t('本周涨粉榜'), href: '/rank?sort=growth', rows: byGrowth, value: (r) => fmtGrowth(r.weeklySubGrowth, lang), up: true },
    { title: t('增速榜'), href: '/rank?sort=rate', rows: byRate, value: (r) => (r.weeklyGrowthRate === null ? '—' : `+${(r.weeklyGrowthRate * 100).toFixed(2)}%`), up: true },
    { title: t('播放总榜'), href: '/rank?sort=views', rows: byViews, value: (r) => fmtCount(r.viewCount, lang) },
    { title: t('新晋百万'), href: '/rank?min=1000000&max=2000000&sort=growth', rows: nm, value: subsOf },
    { title: t('即将百万'), href: '/rank?min=900000&max=1000000', rows: near, value: subsOf },
    { title: t('掉粉榜'), href: '/rank?sort=decline', rows: decline, value: (r) => fmtGrowth(r.weeklySubGrowth, lang) },
    { title: t('AI 博主'), href: '/ai', rows: ai, value: subsOf },
    { title: t('中文博主'), href: '/chinese', rows: zh, value: subsOf }
  ]
    .filter((b) => b.rows.length)
    .slice(0, 8); // 一行 4 张，最多两行

  const base = seo.siteUrl.replace(/\/$/, '');
  const jsonLd = seo.jsonLd
    ? {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: t('榜单大全'),
        url: `${base}/top`,
        mainEntity: { '@type': 'ItemList', numberOfItems: countries.length + tops.length, itemListElement: [...countries, ...tops.map((c) => ({ href: c.href, label: categoryLabel(c, lang) }))].map((x, i) => ({ '@type': 'ListItem', position: i + 1, name: x.label, url: base + x.href })) }
      }
    : null;

  return (
    <>
      {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonForScript(jsonLd) }} />}
      <PageHead
        crumbs={<><Link href="/">{t('首页')}</Link> / {t('榜单大全')}</>}
        title={t('榜单大全')}
        sub={t('按国家、分类、语言以及国家 × 分类组合浏览 YouTube 博主排行榜。数字为收录的频道数。')}
        right={
          <div className="hub-stats">
            {[[num(boards), t('个榜单')], [num(total), t('收录频道')], [num(countries.length), t('国家/地区')], [week.updated ? fmtDate(week.updated) : '—', t('数据更新')]].map(([v, k]) => (
              <div key={k}><b className="num">{v}</b><span>{k}</span></div>
            ))}
          </div>
        }
      />
      <main className="wrap hub">
        <nav className="hub-nav" aria-label={t('榜单大全')}>
          <a href="#featured">{t('精选榜单')}</a>
          <a href="#categories">{t('按分类')}</a>
          <a href="#directory">{t('按国家/地区')}</a>
          {mc.length > 1 && <a href="#matrix">{t('国家 × 分类')}</a>}
        </nav>

        <section id="featured" className="hub-feat">
          {featured.map((b) => (
            <div key={b.title} className="card feat">
              <Link href={b.href} prefetch={false} className="feat-h"><b>{b.title}</b><span aria-hidden="true" className="arrow">→</span></Link>
              <ol>
                {b.rows.map((r, i) => (
                  <li key={r.id}>
                    <Link href={`/channel/${r.id}`} prefetch={false}>
                      <i className="num">{i + 1}</i>
                      <ChannelAvatar title={r.title} src={r.thumbnailUrl} size={24} />
                      <span>{r.title}</span>
                      <b className={`num${b.up ? ' up' : ''}`}>{b.value(r)}</b>
                    </Link>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </section>

        <section id="categories">
          <h2 className="hub-t">{t('按分类')} <small>{num(ix.categories.length)}</small></h2>
          <div className="hub-cats">
            {tops.map((c) => {
              const g = hub.cat.get(String(c.id));
              const kids = ix.categories.filter((k) => k.parentId === c.id).sort((a, b) => b.n - a.n);
              return (
                <div key={c.id} className="card cat-card">
                  <Link href={c.href} prefetch={false} className="cat-h"><b>{categoryLabel(c, lang)}</b><span className="num">{num(c.n)}</span></Link>
                  <div className="cat-m">
                    <span>{t('合计订阅')} <b className="num">{g?.subs ? fmtCount(g.subs, lang) : '—'}</b></span>
                    <span className="cat-av">
                      {(hub.catLeads.get(String(c.id)) || []).map((x) => (
                        <Link key={x.id} href={`/channel/${x.id}`} prefetch={false} title={x.title} aria-label={x.title}><ChannelAvatar title={x.title} src={x.thumb} size={24} /></Link>
                      ))}
                    </span>
                  </div>
                  {kids.length > 0 && (
                    <div className="cat-kids">
                      {kids.map((k) => <Link key={k.id} href={k.href} prefetch={false}>{categoryLabel(k, lang)} <i className="num">{num(k.n)}</i></Link>)}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <HubExplorer countries={countries} languages={languages} />

        {mc.length > 1 && (
          <section id="matrix" className="card hub-dir">
            <div className="hub-bar"><div><h2 className="h2">{t('国家 × 分类')}</h2><p className="sub">{t('频道最多的国家在各分类的收录数，颜色越深频道越多，点击进入对应榜单。')}</p></div></div>
            <div className="hub-scroll">
              <table className="hub-matrix">
                <thead><tr><th>{t('国家/地区')}</th>{tops.map((k) => <th key={k.id}><Link href={k.href} prefetch={false}>{categoryLabel(k, lang)}</Link></th>)}</tr></thead>
                <tbody>
                  {mc.map((c) => (
                    <tr key={c.code}>
                      <th scope="row"><Link href={c.href} prefetch={false}><span aria-hidden="true">{flagOf(c.code)}</span> {countryLabel(c.code, c.name, lang)}</Link></th>
                      {tops.map((k) => {
                        const x = cell.get(`${c.code}|${k.id}`);
                        // 开方让小数值也有可见的深浅差别
                        return <td key={k.id}>{x ? <Link href={x.href} prefetch={false} className="num" style={{ background: `rgba(79,70,229,${(0.06 + 0.3 * Math.sqrt(x.n / maxCell)).toFixed(3)})` }}>{num(x.n)}</Link> : <span>·</span>}</td>;
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>
    </>
  );
}
