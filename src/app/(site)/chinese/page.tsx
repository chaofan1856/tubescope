import { db } from '@/lib/db';
import { cdb } from '@/lib/cache';
import { pageMeta } from '@/lib/seo';
import { plain } from '@/lib/format';
import { parseRankQuery, queryRank, rankQueryToSearch } from '@/lib/rank';
import { latestWeekLabel } from '@/lib/lists';
import { getSession } from '@/lib/session';
import { CHINESE_REGIONS } from '@/lib/constants';
import { getT } from '@/lib/i18n/server';
import { RankRow } from '@/components/RankTable';
import RankList from '@/components/RankList';
import SortBar from '@/components/SortBar';
import ParamTabs from '@/components/ParamTabs';
import TopicSwitch from '@/components/TopicSwitch';
import CountUp from '@/components/CountUp';
import AdSpot from '@/components/Ad';
import { localeOf } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

type Props = { searchParams: Record<string, string | string[] | undefined> };

// 地区标签用中文原文，界面按语言翻译
const REGION_LABEL: Record<string, string> = { CN: '中国大陆', TW: '台湾', HK: '香港', MY: '马来西亚', SG: '新加坡', other: '其他地区' };

export async function generateMetadata() {
  const week = await latestWeekLabel();
  return pageMeta('chinese', { week: week.label }, '/chinese');
}

export default async function ChinesePage({ searchParams }: Props) {
  const t = getT();
  const q = parseRankQuery(searchParams, { chinese: true });
  const named = CHINESE_REGIONS.filter((r) => r !== 'other');
  const base = { status: 'ACTIVE' as const, isChinese: true };
  const [session, week, result, byCountry, total] = await Promise.all([
    getSession(),
    latestWeekLabel(),
    queryRank(q),
    cdb.channel.groupBy({ by: ['countryCode'], where: base, _count: true }),
    cdb.channel.count({ where: base })
  ]);
  const qs = rankQueryToSearch(q);
  const favs = session ? (await db.favorite.findMany({ where: { userId: session.uid }, select: { channelId: true } })).map((f) => f.channelId) : [];
  const counts: Record<string, number> = { other: 0 };
  for (const g of byCountry) {
    if (g.countryCode && named.includes(g.countryCode)) counts[g.countryCode] = g._count;
    else counts.other += g._count;
  }
  const regions = byCountry.filter((g) => g.countryCode).length;
  const num = (n: number) => n.toLocaleString(localeOf(t.lang));

  return (
    <>
      <section className="hero t-zh">
        <div className="wrap rise ai-hero" style={{ position: 'relative', paddingTop: 56, paddingBottom: 56, display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 24, alignItems: 'flex-end' }}>
          <div>
            <TopicSwitch active="chinese" />
            <h1 className="ai-h1" style={{ margin: '14px 0 0', fontSize: 42, fontWeight: 800, letterSpacing: '-.02em' }}>{t('中文博主排行榜')}</h1>
            <p style={{ margin: '10px 0 0', color: '#C5CAD8', maxWidth: 620 }}>{t('以中文为主要语言创作的频道，覆盖中国大陆、港澳台、东南亚及海外中文创作者。')}</p>
          </div>
          <div style={{ display: 'flex', gap: 32 }}>
            {[
              [t('中文博主数'), total],
              [t('覆盖地区'), regions]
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
        <ParamTabs param="region" value={q.region} options={CHINESE_REGIONS.map((r) => ({ value: r, label: REGION_LABEL[r] }))} counts={counts} />
        <AdSpot slot="chinese_banner" lang={t.lang} />
        <section className="card rise" style={{ overflow: 'hidden' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '16px 20px', borderBottom: '1px solid #EEF0F4' }}>
            <span className="mute" style={{ fontSize: 13 }}>{t('{week} · 共 {n} 个', { week: week.label, n: num(result.total) })}</span>
            <SortBar sort={q.sort} exportQuery={qs} loggedIn={!!session} />
          </div>
          <RankList key={qs} initial={plain(result.rows) as RankRow[]} total={result.total} query={qs} favorites={favs} loggedIn={!!session} />
        </section>
      </main>
    </>
  );
}
