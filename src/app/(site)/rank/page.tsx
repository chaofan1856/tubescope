import Link from 'next/link';
import { db } from '@/lib/db';
import { cdb } from '@/lib/cache';
import { pageMeta } from '@/lib/seo';
import { plain } from '@/lib/format';
import { moveScope, parseRankQuery, queryRank, rankQueryToSearch } from '@/lib/rank';
import { categoryOptions, countryOptions, latestWeekLabel } from '@/lib/lists';
import { getSession } from '@/lib/session';
import { MAX_ROWS } from '@/lib/constants';
import RankFilters from '@/components/RankFilters';
import { RankRow } from '@/components/RankTable';
import RankList from '@/components/RankList';
import SortBar from '@/components/SortBar';
import AdSpot from '@/components/Ad';
import PageHead from '@/components/PageHead';
import { getLang, getT } from '@/lib/i18n/server';
import { rankHeading } from '@/lib/top';
import { categoryLabel, countryLabel, localeOf, tidy, translate } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

type Props = { searchParams: Record<string, string | string[] | undefined> };

async function names(sp: Props['searchParams']) {
  const q = parseRankQuery(sp);
  const c = q.country.length === 1 && q.country[0] !== 'unknown' ? await cdb.country.findUnique({ where: { code: q.country[0] } }) : null;
  const cat = q.cat ? await cdb.category.findUnique({ where: { slug: q.cat } }) : null;
  const lang = getT().lang;
  return { q, country: c ? countryLabel(c.code, c.name, lang) : '', category: cat ? categoryLabel(cat, lang) : '' };
}

export async function generateMetadata({ searchParams }: Props) {
  const { q, country, category } = await names(searchParams);
  const week = await latestWeekLabel();
  const lang = getLang();
  const heading = rankHeading(lang, country, category);
  const meta = await pageMeta('rank', { country, category, week: week.label, heading, desc: lang === 'zh' ? '' : translate(lang, '每日采集') }, '/rank' + (q.cat ? `?cat=${q.cat}` : q.country.length === 1 ? `?country=${q.country[0]}` : ''));
  // 带复杂筛选、翻页、排序的组合页不收录，避免重复内容
  // 只有「无参数」「单个分类」「单个国家」三种页面收录；其他任何参数（hl 除外）都 noindex
  const keys = Object.keys(searchParams).filter((k) => k !== 'hl' && searchParams[k] !== undefined && searchParams[k] !== '');
  const simple = keys.length === 0 || (keys.length === 1 && ((keys[0] === 'cat' && !!q.cat) || (keys[0] === 'country' && q.country.length === 1)));
  const complex = !simple;
  return complex ? { ...meta, robots: { index: false, follow: true } } : meta;
}

export default async function RankPage({ searchParams }: Props) {
  const t = getT();
  const { q, country, category } = await names(searchParams);
  const [session, countries, categories, week, result] = await Promise.all([getSession(), countryOptions(), categoryOptions(), latestWeekLabel(), queryRank(q)]);
  const favs = session ? (await db.favorite.findMany({ where: { userId: session.uid }, select: { channelId: true } })).map((f) => f.channelId) : [];
  const rows = plain(result.rows) as RankRow[];
  const shown = Math.min(result.total, MAX_ROWS);
  const qs = rankQueryToSearch(q);
  const num = (n: number) => n.toLocaleString(localeOf(t.lang));
  const topCat = !!q.cat && (await cdb.category.findUnique({ where: { slug: q.cat }, select: { parentId: true } }))?.parentId === null;
  const title = rankHeading(t.lang, country, category);

  return (
    <>
      <PageHead
        crumbs={
          <>
            <Link href="/">{t('首页')}</Link> / {t('排行榜')}
            {category ? ` / ${category}` : ''}
          </>
        }
        title={title}
        sub={
          <>
            {t('{week} · 共 {n} 个频道符合条件', { week: week.label, n: num(result.total) })}
            {result.total > shown ? t('，展示前 {n} 条', { n: num(shown) }) : ''}
          </>
        }
      />
    <main className="wrap" style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 10 }}>
      <RankFilters key={rankQueryToSearch(q)} initial={q} countries={countries} categories={categories} loggedIn={!!session} />

      <AdSpot slot="rank_banner" lang={t.lang} />

      <section className="card" style={{ overflow: 'hidden' }}>
        <div className="list-head">
          <span className="mute" style={{ fontSize: 13 }}>{t('{week} · 共 {n} 个', { week: week.label, n: num(result.total) })}</span>
          <SortBar sort={q.sort} exportQuery={qs} loggedIn={!!session} />
        </div>
        <RankList key={qs} initial={rows} total={result.total} query={qs} favorites={favs} loggedIn={!!session} move={moveScope(q, topCat)} />
      </section>
    </main>
    </>
  );
}
