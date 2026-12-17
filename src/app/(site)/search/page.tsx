import { redirect } from 'next/navigation';
import Link from 'next/link';
import { db } from '@/lib/db';
import { pageMeta } from '@/lib/seo';
import { plain } from '@/lib/format';
import { parseRankQuery, queryRank } from '@/lib/rank';
import { lastPageUrl } from '@/lib/rank';
import { getSession } from '@/lib/session';
import { parseChannelInput } from '@/lib/youtube';
import { PAGE_SIZE } from '@/lib/constants';
import RankTable, { RankRow } from '@/components/RankTable';
import Pager from '@/components/Pager';
import HomeHeroSearch from '@/components/HomeHeroSearch';
import { getT } from '@/lib/i18n/server';

export const dynamic = 'force-dynamic';

type Props = { searchParams: Record<string, string | string[] | undefined> };

export async function generateMetadata({ searchParams }: Props) {
  const q = typeof searchParams.q === 'string' ? searchParams.q : '';
  return pageMeta('search', { q });
}

export default async function SearchPage({ searchParams }: Props) {
  const t = getT();
  const raw = typeof searchParams.q === 'string' ? searchParams.q.trim() : '';
  // 粘贴的是频道链接：直接转换成 ID 或 handle 搜索
  const parsed = raw ? parseChannelInput(raw) : null;
  const term = parsed?.youtubeId || (raw.includes('youtube.com') && parsed?.handle) || raw;
  const q = parseRankQuery(searchParams, { q: term });
  const session = await getSession();
  const result = raw ? await queryRank(q) : { rows: [], total: 0 };
  const over = lastPageUrl('/search', searchParams as Record<string, string | string[] | undefined>, q.page, result.total);
  if (over) redirect(over);
  if (raw && q.page === 1) await db.searchLog.create({ data: { q: raw.slice(0, 200), results: result.total } }).catch(() => {});
  const favs = session ? (await db.favorite.findMany({ where: { userId: session.uid }, select: { channelId: true } })).map((f) => f.channelId) : [];

  return (
    <main className="wrap" style={{ display: 'flex', flexDirection: 'column', gap: 20, paddingTop: 28 }}>
      <section className="hero rise" style={{ borderRadius: 24, padding: '32px 32px 36px' }}>
        <h1 style={{ position: 'relative', margin: '0 0 16px', fontSize: 28, fontWeight: 800 }}>{raw ? t('搜索「{q}」', { q: raw }) : t('搜索频道')}</h1>
        <div style={{ position: 'relative' }}>
          <HomeHeroSearch />
        </div>
      </section>

      {raw && (
        <section className="card rise" style={{ overflow: 'hidden' }}>
          <div style={{ padding: '16px 20px', borderBottom: '1px solid #EEF0F4' }} className="mute">
            {t('找到 {n} 个频道，按订阅数排序').split('{n}').map((part, i) => (i ? [<b key={i} style={{ color: '#0E1222' }}>{result.total.toLocaleString(t.lang === 'en' ? 'en-US' : 'zh-CN')}</b>, part] : part))}
          </div>
          <RankTable rows={plain(result.rows) as RankRow[]} startRank={(q.page - 1) * PAGE_SIZE + 1} favorites={favs} loggedIn={!!session} />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '16px 20px', borderTop: '1px solid #EEF0F4', flexWrap: 'wrap' }}>
            <span className="mute" style={{ fontSize: 13 }}>
              {t('没找到？订阅 5 万以上的频道可以 {link}').split('{link}').map((part, i) => (i ? [<Link key={i} href={`/submit?url=${encodeURIComponent(raw)}`}>{t('提交收录')}</Link>, part] : part))}
            </span>
            <Pager total={result.total} page={q.page} />
          </div>
        </section>
      )}
    </main>
  );
}
