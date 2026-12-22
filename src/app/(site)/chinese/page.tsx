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
import PageHead from '@/components/PageHead';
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
      <PageHead
        tone="zh"
        crumbs={<TopicSwitch active="chinese" />}
        title={t('中文博主排行榜')}
        sub={t('以中文为主要语言创作的频道，覆盖中国大陆、港澳台、东南亚及海外中文创作者。')}
        right={
          <div className="hub-stats">
            {[[t('中文博主数'), total], [t('覆盖地区'), regions]].map(([k, v]) => (
              <div key={k as string}><b className="num">{(v as number).toLocaleString(localeOf(t.lang))}</b><span>{k}</span></div>
            ))}
          </div>
        }
      />
      <main className="wrap" style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 10 }}>
        <ParamTabs param="region" value={q.region} options={CHINESE_REGIONS.map((r) => ({ value: r, label: REGION_LABEL[r] }))} counts={counts} />
        <AdSpot slot="chinese_banner" lang={t.lang} />
        <section className="card rise" style={{ overflow: 'hidden' }}>
          <div className="list-head">
            <span className="mute" style={{ fontSize: 13 }}>{t('{week} · 共 {n} 个', { week: week.label, n: num(result.total) })}</span>
            <SortBar sort={q.sort} exportQuery={qs} loggedIn={!!session} />
          </div>
          <RankList key={qs} initial={plain(result.rows) as RankRow[]} total={result.total} query={qs} favorites={favs} loggedIn={!!session} />
        </section>
      </main>
    </>
  );
}
