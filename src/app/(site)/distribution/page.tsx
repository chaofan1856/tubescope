import Link from 'next/link';
import { cdb } from '@/lib/cache';
import { pageMeta } from '@/lib/seo';
import { fmtCount, fmtDate, fmtGrowth, fmtPct } from '@/lib/format';
import { latestWeekLabel } from '@/lib/lists';
import { LANGUAGES } from '@/lib/constants';
import { distributionStats, GROWTH_BUCKETS, UPLOAD_BUCKETS, YEAR_BUCKETS } from '@/lib/distribution';
import { getT } from '@/lib/i18n/server';
import { categoryLabel, countryLabel, localeOf } from '@/lib/i18n';
import PageHead from '@/components/PageHead';
import CountUp from '@/components/CountUp';
import { Donut, DualBars, fmtShare, Histogram, Meter, PALETTE } from '@/components/Charts';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  return pageMeta('distribution', {}, '/distribution');
}

export default async function DistributionPage() {
  const t = getT();
  const lang = t.lang;
  const loc = localeOf(lang);
  const num = (n: number) => n.toLocaleString(loc);
  const big = (n: number | null | undefined) => fmtCount(n ?? null, lang);
  const [s, week, catRows] = await Promise.all([
    distributionStats(),
    latestWeekLabel(),
    cdb.category.findMany({ where: { parentId: null }, orderBy: { sort: 'asc' }, include: { children: { select: { id: true } } } })
  ]);
  const o = s.o;
  const total = o.total;

  // 分类：二级并入一级
  const catItems = catRows
    .map((c) => {
      const ids = [c.id, ...c.children.map((x) => x.id)];
      const rows = s.cats.filter((r) => r.id !== null && ids.includes(r.id));
      return { label: categoryLabel(c, lang), a: rows.reduce((x, r) => x + r.n, 0), b: rows.reduce((x, r) => x + r.subs, 0), href: `/rank?cat=${c.slug}` };
    })
    .filter((c) => c.a > 0)
    .sort((x, y) => y.a - x.a);
  const noCat = s.cats.find((r) => r.id === null);
  if (noCat) catItems.push({ label: t('未分类'), a: noCat.n, b: noCat.subs, href: '' });

  // 语言：前 6 种，其余合并
  const langName = (code: string | null) => (code ? t(LANGUAGES.find((l) => l.key === code)?.label || code) : t('未标注'));
  const langTop = s.langs.slice(0, 6).map((l, i) => ({ label: langName(l.lang), value: l.n, color: l.lang ? PALETTE[i % PALETTE.length] : '#C9CEDC' }));
  const langRest = s.langs.slice(6).reduce((x, l) => x + l.n, 0);
  if (langRest) langTop.push({ label: t('其他'), value: langRest, color: '#8E95AE' });

  const countryTop = s.countries.slice(0, 20);
  const top10Share = o.subs_sum ? s.top10 / o.subs_sum : 0;
  const top1Share = o.subs_sum ? s.top1pct.subs / o.subs_sum : 0;

  const kpis: [string, React.ReactNode, string][] = [
    [t('收录频道'), <CountUp key="a" value={total} locale={loc} />, t('本周新收录 {n}', { n: num(o.new_week) })],
    [t('总订阅'), big(o.subs_sum), t('{n} 个频道有订阅数据', { n: num(o.with_subs) })],
    [t('总播放'), big(o.views_sum), t('全部收录频道累计')],
    [t('总视频数'), big(o.videos_sum), t('全部收录频道累计')],
    [t('订阅中位数'), big(o.subs_median), t('平均 {n}', { n: big(o.subs_avg) })],
    [t('百万订阅频道'), <CountUp key="b" value={o.million} locale={loc} />, t('占 {p}', { p: fmtShare(o.million, total) })],
    [t('本周新增订阅'), o.with_growth ? fmtGrowth(o.weekly_sum, lang) : '—', o.with_growth ? t('{n} 个频道有周增长数据', { n: num(o.with_growth) }) : t('周增长需积累 7 天数据')],
    [t('周增长率中位数'), o.growth_median === null ? '—' : fmtPct(o.growth_median), o.growth_avg === null ? t('周增长需积累 7 天数据') : t('平均 {n}', { n: fmtPct(o.growth_avg) })]
  ];

  return (
    <>
      <PageHead
        crumbs={
          <>
            <Link href="/">{t('首页')}</Link> / {t('数据分布')}
          </>
        }
        title={t('数据分布')}
        sub={t('当前收录 {n} 个频道（订阅 ≥5 万）；点击任一行查看对应榜单', { n: num(total) })}
        right={
          <span className="eyebrow live">
            {week.updated ? t('{week}数据已更新 · {date}', { week: week.label, date: fmtDate(week.updated) }) : t('{week}数据待首次采集', { week: week.label })}
          </span>
        }
      />
      <main className="wrap" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        <section className="card kpi-grid overlap rise">
          {kpis.map(([k, v, d]) => (
            <div key={k}>
              <div className="k">{k}</div>
              <div className="v">{v}</div>
              <div className="d">{d}</div>
            </div>
          ))}
        </section>

        <div className="dash-2">
          <section className="card panel reveal">
            <div className="panel-h">
              <div>
                <h2 className="h3">{t('订阅层级')}</h2>
                <p className="sub">{t('频道数量与订阅总量在各层级的占比：头部少数频道占据大部分订阅')}</p>
              </div>
            </div>
            <DualBars
              rows={s.tiers.map((x) => ({ label: t(x.label), a: x.n, b: x.subs, href: x.href }))}
              aLabel={t('频道数')}
              bLabel={t('订阅总量')}
              fmtA={num}
              fmtB={big}
            />
          </section>
          <section className="card panel reveal">
            <div className="panel-h">
              <div>
                <h2 className="h3">{t('头部集中度')}</h2>
                <p className="sub">{t('头部频道的订阅数占全部收录频道订阅总量的比例')}</p>
              </div>
            </div>
            <div className="conc">
              <div>
                <span className="k">{t('前 10 个频道')}</span>
                <b className="grad-text">{(top10Share * 100).toFixed(1)}%</b>
                <span className="track"><span className="grow" style={{ width: `${top10Share * 100}%` }} /></span>
              </div>
              <div>
                <span className="k">{t('前 1% 频道（{n} 个）', { n: num(s.top1pct.k) })}</span>
                <b className="grad-text">{(top1Share * 100).toFixed(1)}%</b>
                <span className="track"><span className="grow" style={{ width: `${top1Share * 100}%` }} /></span>
              </div>
            </div>
            <div className="tag-grid">
              {[
                [t('AI 博主'), o.ai, '/ai'],
                [t('AI 生成频道'), o.ai_gen, ''],
                [t('中文博主'), o.zh, '/chinese'],
                [t('博主已认领'), o.claimed, '']
              ].map(([k, v, href]) => {
                const inner = (
                  <>
                    <span>{k}</span>
                    <b className="num">{num(v as number)}</b>
                    <em>{fmtShare(v as number, total)}</em>
                  </>
                );
                return href ? (
                  <Link prefetch={false} key={k as string} href={href as string}>
                    {inner}
                  </Link>
                ) : (
                  <div key={k as string}>{inner}</div>
                );
              })}
            </div>
          </section>
        </div>

        <section className="card reveal" style={{ overflow: 'hidden' }}>
          <div className="panel-h" style={{ padding: '22px 24px 14px' }}>
            <div>
              <h2 className="h3">{t('国家/地区明细（前 20）')}</h2>
              <p className="sub">
                {t('频道国家取自频道自填信息，约四分之一未填写，归入')}
                <Link href="/rank?country=unknown">{t('「未知国家」')}</Link>
              </p>
            </div>
            <Link href="/rank" style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
              {t('查看完整榜单')} <span className="arrow">→</span>
            </Link>
          </div>
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>{t('国家/地区')}</th>
                  <th className="r">{t('频道数')}</th>
                  <th style={{ width: '20%' }}>{t('占比')}</th>
                  <th className="r">{t('总订阅')}</th>
                  <th className="r">{t('订阅中位数')}</th>
                  <th className="r">{t('百万级')}</th>
                  <th className="r">{t('总播放')}</th>
                  <th className="r">{t('本周新增订阅')}</th>
                </tr>
              </thead>
              <tbody>
                {countryTop.map((c, i) => (
                  <tr key={c.code || 'unknown'}>
                    <td className="mute num">{i + 1}</td>
                    <td>
                      <Link prefetch={false} href={c.code ? `/top/country/${c.code.toLowerCase()}` : '/rank?country=unknown'} className="cty">
                        <span className="code">{c.code || '??'}</span>
                        {c.code ? countryLabel(c.code, c.name, lang) : t('未知国家')}
                      </Link>
                    </td>
                    <td className="r num">
                      <b>{num(c.n)}</b>
                    </td>
                    <td>
                      <span className="share">
                        <span className="track">
                          <span className="grow" style={{ width: `${(c.n / (countryTop[0]?.n || 1)) * 100}%`, animationDelay: `${i * 0.03}s` }} />
                        </span>
                        <em className="num">{fmtShare(c.n, total)}</em>
                      </span>
                    </td>
                    <td className="r num">{big(c.subs)}</td>
                    <td className="r num">{big(c.median)}</td>
                    <td className="r num">{num(c.million)}</td>
                    <td className="r num">{big(c.views)}</td>
                    <td className="r num">{c.with_growth ? <span className={c.growth >= 0 ? 'up' : 'dn'}>{fmtGrowth(c.growth, lang)}</span> : <span className="mute">—</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <div className="dash-2 wide-l">
          <section className="card panel reveal">
            <div className="panel-h">
              <div>
                <h2 className="h3">{t('分类')}</h2>
                <p className="sub">{t('一级分类，含其二级分类；对比频道数与订阅总量的占比')}</p>
              </div>
            </div>
            <DualBars rows={catItems} aLabel={t('频道数')} bLabel={t('订阅总量')} fmtA={num} fmtB={big} />
          </section>
          <section className="card panel reveal">
            <div className="panel-h">
              <div>
                <h2 className="h3">{t('内容语言')}</h2>
                <p className="sub">{t('频道主要语言，未标注的单独统计')}</p>
              </div>
            </div>
            <Donut items={langTop} center={num(total)} sub={t('个频道')} />
          </section>
        </div>

        <div className="dash-3">
          {(
            [
              [t('周增长率分布'), t('本周订阅增长率（相对上周）'), GROWTH_BUCKETS, s.growth, t('周增长需积累 7 天数据')],
              [t('更新频率'), t('近 4 周发布的视频数'), UPLOAD_BUCKETS, s.uploads, t('数据积累中')],
              [t('频道开通年份'), t('按 YouTube 频道创建时间'), YEAR_BUCKETS, s.years, t('数据积累中')]
            ] as [string, string, string[], number[], string][]
          ).map(([title, sub, labels, values, empty]) => (
            <section key={title} className="card panel reveal">
              <div className="panel-h">
                <div>
                  <h2 className="h3">{title}</h2>
                  <p className="sub">{sub}</p>
                </div>
              </div>
              <Histogram items={labels.map((l, i) => ({ label: t(l), value: values[i] }))} empty={empty} fmt={num} />
            </section>
          ))}
        </div>

        <section className="card panel reveal">
          <div className="panel-h">
            <div>
              <h2 className="h3">{t('数据覆盖与质量')}</h2>
              <p className="sub">{t('各字段已有数据的频道占比；数据随每周采集逐步补齐')}</p>
            </div>
          </div>
          <div className="meter-grid">
            <Meter label={t('已同步统计数据')} value={o.synced} total={total} hint={t('{n} 个频道', { n: num(o.synced) })} />
            <Meter label={t('订阅数公开')} value={total - o.hidden} total={total} hint={t('隐藏订阅数 {n} 个', { n: num(o.hidden) })} />
            <Meter label={t('已识别国家')} value={total - o.unknown_country} total={total} hint={t('未知国家 {n} 个', { n: num(o.unknown_country) })} />
            <Meter label={t('已分类')} value={total - o.no_cat} total={total} hint={t('未分类 {n} 个', { n: num(o.no_cat) })} />
            <Meter label={t('有周增长数据')} value={o.with_growth} total={total} hint={t('需要至少两次周更快照')} />
            <Meter label={t('已知开通时间')} value={o.with_year} total={total} />
          </div>
        </section>
      </main>
    </>
  );
}
