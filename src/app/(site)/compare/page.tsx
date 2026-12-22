import Link from 'next/link';
import { cdb } from '@/lib/cache';
import { pageMeta } from '@/lib/seo';
import { getT } from '@/lib/i18n/server';
import { categoryLabel, countryLabel, localeOf } from '@/lib/i18n';
import { fmtCount, fmtDate, fmtGrowth, fmtPct } from '@/lib/format';
import { listSelect, trendsFor } from '@/lib/rank';
import { topList } from '@/lib/lists';
import { languageLabel } from '@/lib/top';
import { flagOf } from '@/lib/regions';
import { ChannelAvatar, Sparkline } from '@/components/Bits';
import ComparePicker from '@/components/ComparePicker';
import PageHead from '@/components/PageHead';

export const dynamic = 'force-dynamic';

const MAX = 4;
type Props = { searchParams: { ids?: string | string[] } };

export async function generateMetadata({ searchParams }: Props) {
  // 对比组合有无数种，只收录入口页
  return pageMeta('compare', {}, '/compare', { noindex: !!searchParams.ids });
}

export default async function ComparePage({ searchParams }: Props) {
  const t = getT();
  const lang = t.lang;
  const loc = localeOf(lang);
  const raw = Array.isArray(searchParams.ids) ? searchParams.ids[0] : searchParams.ids;
  const ids = [...new Set((raw || '').split(',').map((x) => x.trim()).filter((x) => /^[\w-]{1,40}$/.test(x)))].slice(0, MAX);
  const found = ids.length
    ? await cdb.channel.findMany({
        where: { id: { in: ids }, status: 'ACTIVE' },
        select: { ...listSelect, language: true, videoCount: true, recentVideos: true, weeklyViewGrowth: true, publishedAt: true, rankGlobal: true, rankCountry: true, rankCategory: true }
      })
    : [];
  const list = ids.map((id) => found.find((c) => c.id === id)).filter((c): c is (typeof found)[number] => !!c);
  const trends = await trendsFor(list.map((c) => c.id));
  const n = (v: bigint | number | null | undefined) => (v === null || v === undefined ? null : Number(v));
  type C = (typeof list)[number];
  const rank = (v: number | null) => (v === null ? '—' : `#${v.toLocaleString(loc)}`);

  // num 有值的行会标出最好的一项；low 表示越小越好（名次）
  const rows: { k: string; num?: (c: C) => number | null; low?: boolean; show: (c: C) => React.ReactNode }[] = [
    { k: t('订阅数'), num: (c) => n(c.subscriberCount), show: (c) => (c.hiddenSubscriberCount ? t('已隐藏') : fmtCount(c.subscriberCount, lang)) },
    { k: t('周增长'), num: (c) => n(c.weeklySubGrowth), show: (c) => fmtGrowth(c.weeklySubGrowth, lang) },
    { k: t('周增长率'), num: (c) => c.weeklyGrowthRate, show: (c) => fmtPct(c.weeklyGrowthRate) },
    { k: t('4 周增长'), num: (c) => n(c.fourWeekSubGrowth), show: (c) => fmtGrowth(c.fourWeekSubGrowth, lang) },
    { k: t('12 周趋势'), show: (c) => <Sparkline data={trends[c.id] || []} lang={lang} /> },
    { k: t('总播放'), num: (c) => n(c.viewCount), show: (c) => fmtCount(c.viewCount, lang) },
    { k: t('本周播放增长'), num: (c) => n(c.weeklyViewGrowth), show: (c) => fmtGrowth(c.weeklyViewGrowth, lang) },
    { k: t('视频数'), num: (c) => c.videoCount, show: (c) => (c.videoCount === null ? '—' : c.videoCount.toLocaleString(loc)) },
    { k: t('平均每条视频播放'), num: (c) => (c.viewCount !== null && c.videoCount ? Number(c.viewCount) / c.videoCount : null), show: (c) => (c.viewCount !== null && c.videoCount ? fmtCount(Math.round(Number(c.viewCount) / c.videoCount), lang) : '—') },
    { k: t('近 4 周发布'), num: (c) => c.recentVideos, show: (c) => (c.recentVideos === null ? '—' : c.recentVideos.toLocaleString(loc)) },
    { k: t('全球排名'), low: true, num: (c) => c.rankGlobal, show: (c) => rank(c.rankGlobal) },
    { k: t('国家内排名'), show: (c) => rank(c.rankCountry) },
    { k: t('分类内排名'), show: (c) => rank(c.rankCategory) },
    { k: t('国家'), show: (c) => (c.countryCode ? <Link href={`/top/country/${c.countryCode.toLowerCase()}`} prefetch={false}>{flagOf(c.countryCode)} {countryLabel(c.countryCode, c.country?.name, lang)}</Link> : '—') },
    { k: t('分类'), show: (c) => (c.category ? <Link href={`/top/category/${c.category.slug}`} prefetch={false}>{categoryLabel(c.category, lang)}</Link> : '—') },
    { k: t('语言'), show: (c) => (c.language ? languageLabel(c.language, lang) : '—') },
    { k: t('频道创建时间'), show: (c) => fmtDate(c.publishedAt) }
  ];
  const best = (r: (typeof rows)[number]) => {
    if (!r.num || list.length < 2) return null;
    const v = list.map(r.num).filter((x): x is number => x !== null);
    if (v.length < 2 || new Set(v).size < 2) return null;
    return r.low ? Math.min(...v) : Math.max(...v);
  };

  const presets = list.length
    ? []
    : (
        await Promise.all([
          topList({ subscriberCount: { not: null } }, 'subs', 3).then((r) => ({ k: t('订阅总榜'), r })),
          topList({ weeklySubGrowth: { gt: 0 } }, 'growth', 3).then((r) => ({ k: t('本周涨粉榜'), r })),
          topList({ isAi: true, isAiGenerated: false }, 'subs', 3).then((r) => ({ k: t('AI 博主'), r })),
          topList({ isChinese: true }, 'subs', 3).then((r) => ({ k: t('中文博主'), r }))
        ])
      ).filter((p) => p.r.length > 1);

  return (
    <>
      <PageHead crumbs={<><Link href="/">{t('首页')}</Link> / {t('频道对比')}</>} title={t('频道对比')} sub={t('最多选择 {n} 个频道，对比订阅、播放、增长和名次。', { n: MAX })} />
      <main className="wrap" style={{ display: 'flex', flexDirection: 'column', gap: 14, paddingTop: 10 }}>
        <ComparePicker max={MAX} picked={list.map((c) => ({ id: c.id, title: c.title, thumbnailUrl: c.thumbnailUrl }))} />
        {list.length > 0 && (
          <section className="card cmp-wrap">
            <table className="cmp">
              <thead>
                <tr>
                  <th />
                  {list.map((c) => (
                    <th key={c.id} scope="col"><Link href={`/channel/${c.id}`} prefetch={false}><ChannelAvatar title={c.title} src={c.thumbnailUrl} size={36} /><span><b>{c.title}</b><small>{c.handle || '—'}</small></span></Link></th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const b = best(r);
                  return (
                    <tr key={r.k}>
                      <th scope="row">{r.k}</th>
                      {list.map((c) => <td key={c.id} className={b !== null && r.num!(c) === b ? 'num best' : 'num'}>{r.show(c)}</td>)}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        )}
        {list.length > 1 && <p className="mute" style={{ margin: 0, fontSize: 12 }}>{t('每行数值最好的一项用绿色标出。「—」表示暂无数据。')}</p>}
        {presets.length > 0 && (
          <section>
            <h2 className="hub-t">{t('试试这些对比')}</h2>
            <div className="hub-feat">
              {presets.map((p) => (
                <Link key={p.k} href={`/compare?ids=${p.r.map((x) => x.id).join(',')}`} prefetch={false} rel="nofollow" className="card cmp-pre">
                  <b>{p.k} Top 3</b>
                  {p.r.map((x) => <span key={x.id}><ChannelAvatar title={x.title} src={x.thumbnailUrl} size={22} /><i>{x.title}</i><small className="num">{fmtCount(x.subscriberCount, lang)}</small></span>)}
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>
    </>
  );
}
