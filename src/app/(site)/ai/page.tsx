import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { pageMeta } from '@/lib/seo';
import { plain } from '@/lib/format';
import { parseRankQuery, queryRank } from '@/lib/rank';
import { lastPageUrl } from '@/lib/rank';
import { latestWeekLabel } from '@/lib/lists';
import { getSession } from '@/lib/session';
import { AI_SUBCATEGORIES, PAGE_SIZE } from '@/lib/constants';
import RankTable, { RankRow } from '@/components/RankTable';
import SortBar from '@/components/SortBar';
import Pager from '@/components/Pager';
import ParamTabs from '@/components/ParamTabs';
import TopicSwitch from '@/components/TopicSwitch';
import { getT } from '@/lib/i18n/server';
import { AdSlot } from '@/components/Bits';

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
    db.channel.groupBy({ by: ['aiSubcategory'], where: { status: 'ACTIVE', isAi: true, isAiGenerated: false }, _count: true }),
    db.channel.count({ where: { status: 'ACTIVE', isAi: true, isAiGenerated: false } }),
    db.channel.count({ where: { status: 'ACTIVE', isAiGenerated: true } })
  ]);
  const over = lastPageUrl('/ai', searchParams as Record<string, string | string[] | undefined>, q.page, result.total);
  if (over) redirect(over);
  const t = getT();
  const favs = session ? (await db.favorite.findMany({ where: { userId: session.uid }, select: { channelId: true } })).map((f) => f.channelId) : [];
  const counts = Object.fromEntries(subCounts.filter((s) => s.aiSubcategory).map((s) => [s.aiSubcategory!, s._count]));

  return (
    <>
      <section className="hero" style={{ background: '#0E1222' }}>
        <svg className="deco" viewBox="0 0 1440 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <circle cx="1200" cy="60" r="200" fill="#FF5A36" opacity="0.18" />
          <circle cx="1320" cy="240" r="120" fill="#2438E8" opacity="0.35" />
        </svg>
        <div className="wrap rise ai-hero" style={{ position: 'relative', paddingTop: 48, paddingBottom: 48, display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 24, alignItems: 'flex-end' }}>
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
                <div style={{ fontSize: 28, fontWeight: 800, whiteSpace: 'nowrap' }}>{(b as number).toLocaleString(t.lang === 'en' ? 'en-US' : 'zh-CN')}</div>
              </div>
            ))}
          </div>
        </div>
      </section>
      <main className="wrap" style={{ display: 'flex', flexDirection: 'column', gap: 20, paddingTop: 24 }}>
        <ParamTabs param="aiSub" value={q.aiSub} options={AI_SUBCATEGORIES.map((s) => ({ value: s, label: s }))} counts={counts} />
        <AdSlot name={t('AI 专题赞助位')} size="1200×90" lang={t.lang} />
        <section className="card rise" style={{ overflow: 'hidden' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '16px 20px', borderBottom: '1px solid #EEF0F4' }}>
            <span className="mute" style={{ fontSize: 13 }}>{t('{week} · 共 {n} 个', { week: week.label, n: result.total.toLocaleString(t.lang === 'en' ? 'en-US' : 'zh-CN') })}</span>
            <SortBar sort={q.sort} exportable={false} />
          </div>
          <RankTable rows={plain(result.rows) as RankRow[]} startRank={(q.page - 1) * PAGE_SIZE + 1} favorites={favs} loggedIn={!!session} mode="ai" />
          <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '16px 20px', borderTop: '1px solid #EEF0F4' }}>
            <Pager total={result.total} page={q.page} />
          </div>
        </section>
      </main>
    </>
  );
}
