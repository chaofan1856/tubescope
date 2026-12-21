import { db } from '@/lib/db';
import { cdb } from '@/lib/cache';
import { pageMeta } from '@/lib/seo';
import { plain } from '@/lib/format';
import { parseRankQuery, queryRank, rankQueryToSearch } from '@/lib/rank';
import { latestWeekLabel } from '@/lib/lists';
import { getSession } from '@/lib/session';
import { AI_SUBCATEGORIES } from '@/lib/constants';
import { RankRow } from '@/components/RankTable';
import RankList from '@/components/RankList';
import SortBar from '@/components/SortBar';
import ParamTabs from '@/components/ParamTabs';
import TopicSwitch from '@/components/TopicSwitch';
import CountUp from '@/components/CountUp';
import { getT } from '@/lib/i18n/server';
import AdSpot from '@/components/Ad';
import { localeOf } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

type Props = { searchParams: Record<string, string | string[] | undefined> };

export async function generateMetadata() {
  const week = await latestWeekLabel();
  return pageMeta('ai', { week: week.label }, '/ai');
}

export default async function AiPage({ searchParams }: Props) {
  const q = parseRankQuery(searchParams, { ai: true });
  const [session, week, result, subCounts, total, generated] = await Promise.all([
    getSession(),
    latestWeekLabel(),
    queryRank(q),
    cdb.channel.groupBy({ by: ['aiSubcategory'], where: { status: 'ACTIVE', isAi: true, isAiGenerated: false }, _count: true }),
    cdb.channel.count({ where: { status: 'ACTIVE', isAi: true, isAiGenerated: false } }),
    cdb.channel.count({ where: { status: 'ACTIVE', isAiGenerated: true } })
  ]);
  const qs = rankQueryToSearch(q);
  const t = getT();
  const favs = session ? (await db.favorite.findMany({ where: { userId: session.uid }, select: { channelId: true } })).map((f) => f.channelId) : [];
  const counts = Object.fromEntries(subCounts.filter((s) => s.aiSubcategory).map((s) => [s.aiSubcategory!, s._count]));

  return (
    <>
      <section className="hero t-ai">
        <div className="wrap rise ai-hero" style={{ position: 'relative', paddingTop: 56, paddingBottom: 56, display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 24, alignItems: 'flex-end' }}>
          <div>
            <TopicSwitch active="ai" />
            <h1 className="ai-h1" style={{ margin: '14px 0 0', fontSize: 42, fontWeight: 800, letterSpacing: '-.02em' }}>{t('AI 博主排行榜')}</h1>
            <p style={{ margin: '10px 0 0', color: '#C5CAD8', maxWidth: 620 }}>
              {t('以 AI 为主要内容的频道：资讯、工具测评、编程开发、论文解读等。AI 自动生成内容的频道单独标注，不计入本榜。')}
            </p>
          </div>
          <div style={{ display: 'flex', gap: 32 }}>
            {[
              [t('AI 博主'), total],
              [t('AI 生成频道'), generated]
            ].map(([a, b]) => (
              <div key={a as string}>
                <div style={{ fontSize: 13, color: '#9AA1B4' }}>{a}</div>
                <div style={{ fontSize: 32, fontWeight: 800, whiteSpace: 'nowrap' }}><CountUp value={b as number} locale={localeOf(t.lang)} /></div>
              </div>
            ))}
          </div>
        </div>
      </section>
      <main className="wrap" style={{ display: 'flex', flexDirection: 'column', gap: 20, paddingTop: 24 }}>
        <ParamTabs param="aiSub" value={q.aiSub} options={AI_SUBCATEGORIES.map((s) => ({ value: s, label: s }))} counts={counts} />
        <AdSpot slot="ai_banner" lang={t.lang} />
        <section className="card rise" style={{ overflow: 'hidden' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '16px 20px', borderBottom: '1px solid #EEF0F4' }}>
            <span className="mute" style={{ fontSize: 13 }}>{t('{week} · 共 {n} 个', { week: week.label, n: result.total.toLocaleString(localeOf(t.lang)) })}</span>
            <SortBar sort={q.sort} exportQuery={qs} loggedIn={!!session} />
          </div>
          <RankList key={qs} initial={plain(result.rows) as RankRow[]} total={result.total} query={qs} favorites={favs} loggedIn={!!session} mode="ai" />
        </section>
      </main>
    </>
  );
}
