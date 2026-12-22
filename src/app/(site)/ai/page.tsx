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
import PageHead from '@/components/PageHead';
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
      <PageHead
        tone="ai"
        crumbs={<TopicSwitch active="ai" />}
        title={t('AI 博主排行榜')}
        sub={t('以 AI 为主要内容的频道：资讯、工具测评、编程开发、论文解读等。AI 自动生成内容的频道单独标注，不计入本榜。')}
        right={
          <div className="hub-stats">
            {[[t('AI 博主'), total], [t('AI 生成频道'), generated]].map(([k, v]) => (
              <div key={k as string}><b className="num">{(v as number).toLocaleString(localeOf(t.lang))}</b><span>{k}</span></div>
            ))}
          </div>
        }
      />
      <main className="wrap" style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 10 }}>
        <ParamTabs param="aiSub" value={q.aiSub} options={AI_SUBCATEGORIES.map((s) => ({ value: s, label: s }))} counts={counts} />
        <AdSpot slot="ai_banner" lang={t.lang} />
        <section className="card rise" style={{ overflow: 'hidden' }}>
          <div className="list-head">
            <span className="mute" style={{ fontSize: 13 }}>{t('{week} · 共 {n} 个', { week: week.label, n: result.total.toLocaleString(localeOf(t.lang)) })}</span>
            <SortBar sort={q.sort} exportQuery={qs} loggedIn={!!session} />
          </div>
          <RankList key={qs} initial={plain(result.rows) as RankRow[]} total={result.total} query={qs} favorites={favs} loggedIn={!!session} mode="ai" />
        </section>
      </main>
    </>
  );
}
