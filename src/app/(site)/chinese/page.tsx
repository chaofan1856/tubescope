import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { pageMeta } from '@/lib/seo';
import { plain } from '@/lib/format';
import { lastPageUrl, parseRankQuery, queryRank } from '@/lib/rank';
import { latestWeekLabel } from '@/lib/lists';
import { getSession } from '@/lib/session';
import { CHINESE_REGIONS, PAGE_SIZE } from '@/lib/constants';
import { getT } from '@/lib/i18n/server';
import RankTable, { RankRow } from '@/components/RankTable';
import SortBar from '@/components/SortBar';
import Pager from '@/components/Pager';
import ParamTabs from '@/components/ParamTabs';
import TopicSwitch from '@/components/TopicSwitch';
import { AdSlot } from '@/components/Bits';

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
    db.channel.groupBy({ by: ['countryCode'], where: base, _count: true }),
    db.channel.count({ where: base })
  ]);
  const over = lastPageUrl('/chinese', searchParams, q.page, result.total);
  if (over) redirect(over);
  const favs = session ? (await db.favorite.findMany({ where: { userId: session.uid }, select: { channelId: true } })).map((f) => f.channelId) : [];
  const counts: Record<string, number> = { other: 0 };
  for (const g of byCountry) {
    if (g.countryCode && named.includes(g.countryCode)) counts[g.countryCode] = g._count;
    else counts.other += g._count;
  }
  const regions = byCountry.filter((g) => g.countryCode).length;
  const num = (n: number) => n.toLocaleString(t.lang === 'en' ? 'en-US' : 'zh-CN');

  return (
    <>
      <section className="hero" style={{ background: '#0E1222' }}>
        <svg className="deco" viewBox="0 0 1440 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <circle cx="1200" cy="60" r="200" fill="#E0312B" opacity="0.22" />
          <circle cx="1320" cy="240" r="120" fill="#F5B400" opacity="0.25" />
        </svg>
        <div className="wrap rise ai-hero" style={{ position: 'relative', paddingTop: 48, paddingBottom: 48, display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 24, alignItems: 'flex-end' }}>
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
                <div style={{ fontSize: 28, fontWeight: 800, whiteSpace: 'nowrap' }}>{num(b as number)}</div>
              </div>
            ))}
          </div>
        </div>
      </section>
      <main className="wrap" style={{ display: 'flex', flexDirection: 'column', gap: 20, paddingTop: 24 }}>
        <ParamTabs param="region" value={q.region} options={CHINESE_REGIONS.map((r) => ({ value: r, label: REGION_LABEL[r] }))} counts={counts} />
        <AdSlot name={t('中文博主赞助位')} size="1200×90" lang={t.lang} />
        <section className="card rise" style={{ overflow: 'hidden' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '16px 20px', borderBottom: '1px solid #EEF0F4' }}>
            <span className="mute" style={{ fontSize: 13 }}>{t('{week} · 共 {n} 个', { week: week.label, n: num(result.total) })}</span>
            <SortBar sort={q.sort} exportable={false} />
          </div>
          <RankTable rows={plain(result.rows) as RankRow[]} startRank={(q.page - 1) * PAGE_SIZE + 1} favorites={favs} loggedIn={!!session} />
          <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '16px 20px', borderTop: '1px solid #EEF0F4' }}>
            <Pager total={result.total} page={q.page} />
          </div>
        </section>
      </main>
    </>
  );
}
