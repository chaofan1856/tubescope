'use client';
import Link from 'next/link';
import { memo, useEffect, useMemo, useState } from 'react';
import { App, Button, Table, Tag, Tooltip } from 'antd';
import { StarFilled, StarOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { ChannelAvatar, RankBadge, Sparkline } from './Bits';
import { fmtCount, fmtGrowth, fmtPct } from '@/lib/format';
import { categoryLabel, countryLabel } from '@/lib/i18n';
import { useT } from './LangProvider';

export type RankRow = {
  id: string;
  title: string;
  handle: string | null;
  thumbnailUrl: string | null;
  countryCode: string | null;
  country: { name: string } | null;
  category: { name: string; nameEn?: string | null; slug: string } | null;
  subscriberCount: number | null;
  hiddenSubscriberCount: boolean;
  viewCount: number | null;
  weeklySubGrowth: number | null;
  weeklyGrowthRate: number | null;
  fourWeekSubGrowth: number | null;
  isAi: boolean;
  aiSubcategory: string | null;
  isChinese: boolean;
  aiShare: number | null;
  trend: number[];
  rankMove?: number | null;
  rankMoveCountry?: number | null;
  rankMoveCategory?: number | null;
};

export type MoveScope = 'global' | 'country' | 'category';
const MOVE_FIELD = { global: 'rankMove', country: 'rankMoveCountry', category: 'rankMoveCategory' } as const;

/** 与 7 天前相比的名次变化。没有数据时留空 */
function Move({ r, scope }: { r: RankRow; scope?: MoveScope }) {
  const t = useT();
  const n = scope ? r[MOVE_FIELD[scope]] : null;
  if (n === null || n === undefined) return null;
  if (n === 0) return <span className="mv" title={t('名次与 7 天前相同')}>–</span>;
  const up = n > 0;
  const label = t(up ? '名次较 7 天前上升 {n}' : '名次较 7 天前下降 {n}', { n: Math.abs(n) });
  return (
    <span className={`mv ${up ? 'up' : 'dn'}`} title={label} aria-label={label}>
      {up ? '▲' : '▼'}{Math.abs(n)}
    </span>
  );
}

export function FavoriteButton({ channelId, initial, loggedIn }: { channelId: string; initial: boolean; loggedIn: boolean }) {
  const [on, setOn] = useState(initial);
  const { message } = App.useApp();
  const t = useT();
  async function toggle() {
    if (!loggedIn) {
      message.info(t('登录后可以收藏频道'));
      return;
    }
    const r = await fetch('/api/favorites', { method: on ? 'DELETE' : 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ channelId }) });
    const j = await r.json();
    if (!r.ok) return message.error(j.error || t('操作失败'));
    setOn(!on);
    message.success(on ? t('已取消收藏') : t('已收藏，可在个人中心查看'));
  }
  return (
    <Tooltip title={on ? t('取消收藏') : t('收藏')}>
      <Button type="text" aria-label={t('收藏')} onClick={toggle} icon={on ? <StarFilled style={{ color: '#FF5A36' }} /> : <StarOutlined />} />
    </Tooltip>
  );
}

export default function RankTable({
  rows,
  startRank = 1,
  favorites = [],
  loggedIn = false,
  mode = 'full',
  move
}: {
  rows: RankRow[];
  startRank?: number;
  favorites?: string[];
  loggedIn?: boolean;
  mode?: 'full' | 'compact' | 'ai';
  move?: MoveScope;
}) {
  const t = useT();
  const lang = t.lang;
  // 挂载后只渲染当前屏幕对应的一种（手机卡片或桌面表格），1,000 条时 DOM 减半；服务端两种都输出，由 CSS 切换
  const [vp, setVp] = useState<'both' | 'm' | 'd'>('both');
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 760px)');
    const f = () => setVp(mq.matches ? 'm' : 'd');
    f();
    mq.addEventListener('change', f);
    return () => mq.removeEventListener('change', f);
  }, []);
  const country = (r: RankRow) => countryLabel(r.countryCode, r.country?.name, lang);
  // 列定义按「本段起始名次」生成；表格按 100 行分段渲染，每段 memo，滚动加载时只渲染新增的一段
  const makeCols = useMemo(() => {
  const fav = new Set(favorites);
  return (start: number): ColumnsType<RankRow> => [
    { title: '#', key: 'rank', width: move ? 86 : 64, render: (_v, r, i) => <span className="rk-cell"><RankBadge n={start + i} /><Move r={r} scope={move} /></span> },
    {
      title: t('频道'),
      key: 'title',
      render: (_v, r) => (
        <Link href={`/channel/${r.id}`} prefetch={false} className="ch-cell">
          <ChannelAvatar title={r.title} src={r.thumbnailUrl} />
          <span style={{ minWidth: 0 }}>
            <b>{r.title}</b>
            <small>{r.handle || '—'}</small>
          </span>
        </Link>
      )
    },
    ...(mode === 'ai'
      ? [{ title: t('AI 子类'), key: 'aiSub', width: 130, render: (_v: unknown, r: RankRow) => (r.aiSubcategory ? <Tag color="blue">{t(r.aiSubcategory)}</Tag> : '—') }]
      : []),
    { title: t('国家'), key: 'country', width: 100, render: (_v, r) => (r.countryCode ? country(r) : <span className="mute">{t('未知')}</span>) },
    ...(mode !== 'ai' ? [{ title: t('分类'), key: 'cat', width: 110, render: (_v: unknown, r: RankRow) => (r.category ? <Tag>{categoryLabel(r.category, lang)}</Tag> : '—') }] : []),
    {
      title: t('订阅数'),
      key: 'subs',
      align: 'right',
      width: 120,
      render: (_v, r) => <b className="num">{r.hiddenSubscriberCount ? <span className="mute">{t('已隐藏')}</span> : fmtCount(r.subscriberCount, lang)}</b>
    },
    {
      title: t('周增长'),
      key: 'growth',
      align: 'right',
      width: 120,
      render: (_v, r) =>
        r.weeklySubGrowth === null ? (
          <span className="mute">—</span>
        ) : (
          <span className={r.weeklySubGrowth >= 0 ? 'up num' : 'dn num'}>
            {fmtGrowth(r.weeklySubGrowth, lang)}
            {r.weeklyGrowthRate !== null && <small style={{ display: 'block', fontWeight: 400, fontSize: 12 }}>{fmtPct(r.weeklyGrowthRate)}</small>}
          </span>
        )
    },
    ...(mode === 'full'
      ? [
          {
            title: t('4 周增长'),
            key: 'g4',
            align: 'right' as const,
            width: 110,
            render: (_v: unknown, r: RankRow) => <span className="num">{fmtGrowth(r.fourWeekSubGrowth, lang)}</span>
          }
        ]
      : []),
    { title: t('12 周趋势'), key: 'trend', width: 120, render: (_v, r) => <Sparkline data={r.trend} lang={lang} /> },
    ...(mode !== 'compact'
      ? [{ title: mode === 'ai' ? t('AI 内容占比') : t('总播放'), key: 'views', align: 'right' as const, width: 110, render: (_v: unknown, r: RankRow) => (mode === 'ai' ? (r.aiShare === null ? '—' : `${Math.round(r.aiShare * 100)}%`) : <span className="num">{fmtCount(r.viewCount, lang)}</span>) }]
      : []),
    ...(mode !== 'compact' ? [{ title: '', key: 'fav', width: 56, render: (_v: unknown, r: RankRow) => <FavoriteButton channelId={r.id} initial={fav.has(r.id)} loggedIn={loggedIn} /> }] : [])
  ];
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, lang, loggedIn, favorites, move]);
  const mobile = (
    <div className="m-list only-m">
      {rows.map((r, i) => (
        <MobileRow key={r.id} r={r} n={startRank + i} mode={mode} move={move} />
      ))}
      {!rows.length && <div className="m-empty">{t('没有符合条件的频道，试试放宽筛选条件')}</div>}
    </div>
  );

  return (
    <>
    {vp !== 'd' && mobile}
    {vp !== 'm' && (
      <div className="rank-table-wrap only-d">
        <div style={{ minWidth: mode === 'compact' ? 900 : 1180 }}>
          {(rows.length ? chunks(rows) : [[]]).map((part, k) => (
            <ChunkTable key={k} rows={part} start={startRank + k * CHUNK} first={k === 0} makeCols={makeCols} empty={t('没有符合条件的频道，试试放宽筛选条件')} />
          ))}
        </div>
      </div>
    )}
    </>
  );
}

const CHUNK = 100;
function chunks<T>(a: T[]): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < a.length; i += CHUNK) out.push(a.slice(i, i + CHUNK));
  return out;
}

// 表格分段：只有第一段显示表头；固定列宽布局保证各段列对齐。内容没变的段跳过重渲染
const ChunkTable = memo(
  function ChunkTable({ rows, start, first, makeCols, empty }: { rows: RankRow[]; start: number; first: boolean; makeCols: (start: number) => ColumnsType<RankRow>; empty: string }) {
    const cols = useMemo(() => makeCols(start), [makeCols, start]);
    return <Table<RankRow> className={`rank-table${first ? '' : ' rank-table-cont'}`} rowKey="id" columns={cols} dataSource={rows} pagination={false} showHeader={first} tableLayout="fixed" locale={{ emptyText: empty }} />;
  },
  (a, b) => a.start === b.start && a.first === b.first && a.makeCols === b.makeCols && a.rows.length === b.rows.length && a.rows[0]?.id === b.rows[0]?.id && a.rows[a.rows.length - 1]?.id === b.rows[b.rows.length - 1]?.id
);

// 移动端卡片行：排名 / 头像 / 名称与国家分类 / 订阅与周增长。memo 后滚动加载只渲染新增的行
const MobileRow = memo(function MobileRow({ r, n, mode, move }: { r: RankRow; n: number; mode: 'full' | 'compact' | 'ai'; move?: MoveScope }) {
  const t = useT();
  const lang = t.lang;
  const ctry = r.countryCode ? countryLabel(r.countryCode, r.country?.name, lang) : t('未知国家');
  const meta = mode === 'ai' ? [r.aiSubcategory ? t(r.aiSubcategory) : null, ctry] : [ctry, categoryLabel(r.category, lang)];
  return (
    <Link href={`/channel/${r.id}`} prefetch={false} className="m-row">
      <span className="rk-cell"><RankBadge n={n} /><Move r={r} scope={move} /></span>
      <ChannelAvatar title={r.title} src={r.thumbnailUrl} />
      <span style={{ minWidth: 0 }}>
        <span className="t">{r.title}</span>
        <span className="s">{meta.filter(Boolean).join(' · ')}</span>
      </span>
      <span className="v">
        <b>{r.hiddenSubscriberCount ? <span className="mute">{t('已隐藏')}</span> : fmtCount(r.subscriberCount, lang)}</b>
        {r.weeklySubGrowth === null ? (
          <small className="mute">—</small>
        ) : (
          <small className={r.weeklySubGrowth >= 0 ? 'up' : 'dn'}>
            {fmtGrowth(r.weeklySubGrowth, lang)}
            {r.weeklyGrowthRate !== null ? ` · ${fmtPct(r.weeklyGrowthRate)}` : ''}
          </small>
        )}
      </span>
    </Link>
  );
});
