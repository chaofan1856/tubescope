'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Input, Segmented } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import { ChannelAvatar } from './Bits';
import { useT } from './LangProvider';
import { fmtCount, fmtGrowth } from '@/lib/format';
import { localeOf } from '@/lib/i18n';
import { REGIONS } from '@/lib/regions';

export type HubRow = { key: string; href: string; label: string; code?: string; icon?: string; region?: string; n: number; subs: number; million: number; growth: number | null; lead: { id: string; title: string; thumb: string | null } | null };
type SortKey = 'n' | 'subs' | 'million' | 'growth' | 'label';

/** 国家 / 语言目录表：搜索、按地区筛选、点表头排序。数据一次给全，筛选不请求服务器 */
export default function HubExplorer({ countries, languages }: { countries: HubRow[]; languages: HubRow[] }) {
  const t = useT();
  const loc = localeOf(t.lang);
  const [tab, setTab] = useState<'country' | 'language'>('country');
  const [q, setQ] = useState('');
  const [region, setRegion] = useState('');
  const [sort, setSort] = useState<SortKey>('n');
  const [all, setAll] = useState(false);
  const src = tab === 'country' ? countries : languages;
  const max = useMemo(() => Math.max(1, ...src.map((r) => r.n)), [src]);
  const rows = useMemo(() => {
    const k = q.trim().toLocaleLowerCase(loc);
    const list = src.filter((r) => (!k || r.label.toLocaleLowerCase(loc).includes(k) || r.key.toLowerCase() === k) && (tab !== 'country' || !region || r.region === region));
    return [...list].sort((a, b) => (sort === 'label' ? a.label.localeCompare(b.label, loc) : (b[sort] ?? -Infinity) === (a[sort] ?? -Infinity) ? b.n - a.n : (b[sort] ?? -Infinity) > (a[sort] ?? -Infinity) ? 1 : -1));
  }, [src, q, region, sort, tab, loc]);
  const LIMIT = 30;
  const collapsed = !all && !q && !region && rows.length > LIMIT + 5;
  const regions = REGIONS.filter((r) => countries.some((c) => c.region === r.key));
  const th = (key: SortKey, label: string, cls = '') => (
    <th className={cls} aria-sort={sort === key ? (key === 'label' ? 'ascending' : 'descending') : undefined}>
      <button type="button" onClick={() => setSort(key)} className={sort === key ? 'on' : ''}>
        {label}
        <i aria-hidden="true">{sort === key ? (key === 'label' ? '↑' : '↓') : '↕'}</i>
      </button>
    </th>
  );
  return (
    <section className="card hub-dir" id="directory">
      <div className="hub-bar">
        <Segmented
          value={tab}
          onChange={(v) => {
            setTab(v as any);
            setRegion('');
            setAll(false);
          }}
          options={[
            { value: 'country', label: `${t('按国家/地区')} ${countries.length.toLocaleString(loc)}` },
            { value: 'language', label: `${t('按语言')} ${languages.length.toLocaleString(loc)}` }
          ]}
        />
        <Input allowClear prefix={<SearchOutlined />} value={q} onChange={(e) => setQ(e.target.value)} placeholder={tab === 'country' ? t('搜索国家/地区') : t('搜索语言')} className="hub-q" />
      </div>
      {tab === 'country' && regions.length > 1 && (
        <div className="hub-chips" role="group" aria-label={t('地区')}>
          {[{ key: '', label: '全部' }, ...regions].map((r) => (
            <button key={r.key} type="button" aria-pressed={region === r.key} className={region === r.key ? 'on' : ''} onClick={() => setRegion(r.key)}>
              {t(r.label)}
            </button>
          ))}
        </div>
      )}
      <div className="hub-scroll">
        <table className="hub-table">
          <thead>
            <tr>
              <th className="c-i">#</th>
              {th('label', tab === 'country' ? t('国家/地区') : t('语言'))}
              {th('n', t('收录频道'), 'r')}
              {th('subs', t('合计订阅'), 'r')}
              {th('million', t('百万订阅频道'), 'r')}
              {th('growth', t('周增长'), 'r')}
              <th className="only-d">{t('订阅最多')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              // 折叠的行仍然输出在页面里，搜索引擎能看到全部链接
              <tr key={r.key} hidden={collapsed && i >= LIMIT}>
                <td className="c-i num">{i + 1}</td>
                <td>
                  <Link href={r.href} prefetch={false} className="hub-name">
                    {r.icon && <span className="flag" aria-hidden="true">{r.icon}</span>}
                    <b>{r.label}</b>
                  </Link>
                </td>
                <td className="r num">
                  <span className="hub-n">
                    <i style={{ width: `${Math.max(2, (r.n / max) * 100)}%` }} aria-hidden="true" />
                    {r.n.toLocaleString(loc)}
                  </span>
                </td>
                <td className="r num">{r.subs ? fmtCount(r.subs, t.lang) : '—'}</td>
                <td className="r num">{r.million.toLocaleString(loc)}</td>
                <td className={`r num ${r.growth === null ? 'mute' : r.growth >= 0 ? 'up' : 'dn'}`}>{fmtGrowth(r.growth, t.lang)}</td>
                <td className="only-d">
                  {r.lead ? (
                    <Link href={`/channel/${r.lead.id}`} prefetch={false} className="hub-lead">
                      <ChannelAvatar title={r.lead.title} src={r.lead.thumb} size={22} />
                      <span>{r.lead.title}</span>
                    </Link>
                  ) : (
                    '—'
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <p className="hub-empty">{t('没有匹配的榜单')}</p>}
      </div>
      {collapsed && (
        <button type="button" className="hub-more" onClick={() => setAll(true)}>
          {t('展开全部 {n} 个', { n: rows.length.toLocaleString(loc) })}
        </button>
      )}
    </section>
  );
}
