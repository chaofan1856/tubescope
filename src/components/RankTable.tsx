'use client';
import Link from 'next/link';
import { useState } from 'react';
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
};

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
  mode = 'full'
}: {
  rows: RankRow[];
  startRank?: number;
  favorites?: string[];
  loggedIn?: boolean;
  mode?: 'full' | 'compact' | 'ai';
}) {
  const fav = new Set(favorites);
  const t = useT();
  const lang = t.lang;
  const country = (r: RankRow) => countryLabel(r.countryCode, r.country?.name, lang);
  const cols: ColumnsType<RankRow> = [
    { title: '#', key: 'rank', width: 64, render: (_v, _r, i) => <RankBadge n={startRank + i} /> },
    {
      title: t('频道'),
      key: 'title',
      render: (_v, r) => (
        <Link href={`/channel/${r.id}`} className="ch-cell">
          <ChannelAvatar title={r.title} src={r.thumbnailUrl} />
          <span style={{ minWidth: 0 }}>
            <b>{r.title}</b>
            <small>{r.handle || '—'}</small>
          </span>
        </Link>
      )
    },
    ...(mode === 'ai'
      ? [{ title: t('AI 子类'), key: 'aiSub', render: (_v: unknown, r: RankRow) => (r.aiSubcategory ? <Tag color="blue">{t(r.aiSubcategory)}</Tag> : '—') }]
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
  // 移动端卡片列表：排名 / 头像 / 名称与国家分类 / 订阅与周增长
  const mobile = (
    <div className="m-list only-m">
      {rows.map((r, i) => {
        const ctry = r.countryCode ? country(r) : t('未知国家');
        const meta = mode === 'ai' ? [r.aiSubcategory ? t(r.aiSubcategory) : null, ctry] : [ctry, categoryLabel(r.category, lang)];
        return (
          <Link key={r.id} href={`/channel/${r.id}`} className="m-row">
            <RankBadge n={startRank + i} />
            <ChannelAvatar title={r.title} src={r.thumbnailUrl} />
            <span style={{ minWidth: 0 }}>
              <span className="t">{r.title}</span>
              <span className="s">{meta.filter(Boolean).join(" · ")}</span>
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
      })}
      {!rows.length && <div className="m-empty">{t('没有符合条件的频道，试试放宽筛选条件')}</div>}
    </div>
  );

  return (
    <>
    {mobile}
    <Table<RankRow>
      className="rank-table only-d"
      rowKey="id"
      columns={cols}
      dataSource={rows}
      pagination={false}
      scroll={{ x: mode === 'compact' ? 720 : 1000 }}
      locale={{ emptyText: t('没有符合条件的频道，试试放宽筛选条件') }}
    />
    </>
  );
}
