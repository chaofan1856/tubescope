import { redirect } from 'next/navigation';
import Link from 'next/link';
import { db } from '@/lib/db';
import { pageMeta } from '@/lib/seo';
import { plain } from '@/lib/format';
import { parseRankQuery, queryRank } from '@/lib/rank';
import { lastPageUrl } from '@/lib/rank';
import { categoryOptions, countryOptions, latestWeekLabel } from '@/lib/lists';
import { getSession } from '@/lib/session';
import { PAGE_SIZE, MAX_PAGES } from '@/lib/constants';
import RankFilters from '@/components/RankFilters';
import RankTable, { RankRow } from '@/components/RankTable';
import SortBar from '@/components/SortBar';
import Pager from '@/components/Pager';
import { AdSlot } from '@/components/Bits';
import { getT } from '@/lib/i18n/server';
import { categoryLabel, countryLabel } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

type Props = { searchParams: Record<string, string | string[] | undefined> };

async function names(sp: Props['searchParams']) {
  const q = parseRankQuery(sp);
  const c = q.country.length === 1 && q.country[0] !== 'unknown' ? await db.country.findUnique({ where: { code: q.country[0] } }) : null;
  const cat = q.cat ? await db.category.findUnique({ where: { slug: q.cat } }) : null;
  const lang = getT().lang;
  return { q, country: c ? countryLabel(c.code, c.name, lang) : '', category: cat ? categoryLabel(cat, lang) : '' };
}

export async function generateMetadata({ searchParams }: Props) {
  const { q, country, category } = await names(searchParams);
  const week = await latestWeekLabel();
  const meta = await pageMeta('rank', { country, category, week: week.label }, '/rank' + (q.cat ? `?cat=${q.cat}` : q.country.length === 1 ? `?country=${q.country[0]}` : ''));
  // 带复杂筛选、翻页、排序的组合页不收录，避免重复内容
  const complex = q.page > 1 || q.sort !== 'subs' || q.country.length > 1 || (q.country.length && q.cat) || q.min !== undefined || q.rate !== undefined || q.q;
  return complex ? { ...meta, robots: { index: false, follow: true } } : meta;
}

export default async function RankPage({ searchParams }: Props) {
  const t = getT();
  const { q, country, category } = await names(searchParams);
  const [session, countries, categories, week, result] = await Promise.all([getSession(), countryOptions(), categoryOptions(), latestWeekLabel(), queryRank(q)]);
  const over = lastPageUrl('/rank', searchParams as Record<string, string | string[] | undefined>, q.page, result.total);
  if (over) redirect(over);
  const favs = session ? (await db.favorite.findMany({ where: { userId: session.uid }, select: { channelId: true } })).map((f) => f.channelId) : [];
  const rows = plain(result.rows) as RankRow[];
  const shown = Math.min(result.total, MAX_PAGES * PAGE_SIZE);
  const num = (n: number) => n.toLocaleString(t.lang === 'en' ? 'en-US' : 'zh-CN');
  const title = (t.lang === 'en' ? ['Top', country, category, 'YouTube Channels'].filter(Boolean).join(' ') : `${country}${category}YouTube 频道排行榜`);

  return (
    <main className="wrap" style={{ display: 'flex', flexDirection: 'column', gap: 20, paddingTop: 28 }}>
      <nav className="mute" style={{ fontSize: 13 }}>
        <Link href="/">{t('首页')}</Link> / {t('排行榜')}{category ? ` / ${category}` : ''}
      </nav>
      <header className="rise" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16 }}>
        <div>
          <h1 className="h1" style={{ fontSize: 34 }}>{title}</h1>
          <p className="sub">
            {t('{week} · 共 {n} 个频道符合条件', { week: week.label, n: num(result.total) })}
            {result.total > shown ? t('，展示前 {n} 条', { n: num(shown) }) : ''}
          </p>
        </div>
      </header>

      <RankFilters initial={q} countries={countries} categories={categories} loggedIn={!!session} />

      <AdSlot name={t('排行榜通栏广告')} size="1200×90" lang={t.lang} />

      <section className="card rise" style={{ overflow: 'hidden', animationDelay: '.1s' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '16px 20px', borderBottom: '1px solid #EEF0F4' }}>
          <span className="mute" style={{ fontSize: 13 }}>
            {t('第 {a}–{b} 名', { a: num((q.page - 1) * PAGE_SIZE + 1), b: num(Math.min(q.page * PAGE_SIZE, shown)) })}
          </span>
          <SortBar sort={q.sort} />
        </div>
        <RankTable rows={rows} startRank={(q.page - 1) * PAGE_SIZE + 1} favorites={favs} loggedIn={!!session} />
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '16px 20px', borderTop: '1px solid #EEF0F4' }}>
          <span className="mute" style={{ fontSize: 13 }}>{t('列表最多展示前 1,000 条，缩小筛选范围可以看到更多频道')}</span>
          <Pager total={result.total} page={q.page} />
        </div>
      </section>
    </main>
  );
}
