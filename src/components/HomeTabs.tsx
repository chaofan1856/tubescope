'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Empty, Segmented } from 'antd';
import RankTable, { RankRow } from './RankTable';
import { useT } from './LangProvider';

export default function HomeTabs({ lists, week }: { lists: Record<string, RankRow[]>; week: string }) {
  const t = useT();
  const tabs = ['订阅总榜', '周增长榜', '新晋百万', '播放总榜'];
  const [tab, setTab] = useState(tabs[0]);
  const rows = lists[tab] || [];
  return (
    <section className="card rise" style={{ overflow: 'hidden' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '22px 24px 18px' }}>
        <div>
          <h2 className="h2">{t('本周榜单')}</h2>
          <p className="sub">{t('{week} · 与上周快照对比', { week })}</p>
        </div>
        <Segmented options={tabs.map((v) => ({ value: v, label: t(v) }))} value={tab} onChange={(v) => setTab(String(v))} />
      </div>
      <div key={tab} className="fade">
        {rows.length ? (
          <RankTable rows={rows} mode="compact" />
        ) : (
          <Empty style={{ padding: '32px 0 40px' }} description={tab === '订阅总榜' || tab === '播放总榜' ? t('还没有数据，请在后台录入或运行采集') : t('需要两周以上的快照，第二次周更后生成')} />
        )}
      </div>
      <div style={{ padding: '14px 24px', borderTop: '1px solid #EEF0F4', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span className="mute" style={{ fontSize: 13 }}>{t('列表最多展示前 1,000 条')}</span>
        <Link href="/rank" style={{ fontWeight: 600 }}>
          {t('查看完整排行榜')} <span className="arrow">→</span>
        </Link>
      </div>
    </section>
  );
}
