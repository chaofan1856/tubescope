'use client';
import { useState } from 'react';
import { Empty, Segmented } from 'antd';
import { fmtCount, fmtGrowth } from '@/lib/format';
import { useT } from './LangProvider';

type Point = { week: string; subs: number | null; views: number | null };

/** 订阅/播放周走势，SVG 绘制，悬停显示数值 */
export default function TrendChart({ points }: { points: Point[] }) {
  const t = useT();
  const lang = t.lang;
  const [metric, setMetric] = useState<'subs' | 'views'>('subs');
  const [hover, setHover] = useState<number | null>(null);
  const data = points.filter((p) => p[metric] !== null);
  const W = 760;
  const H = 240;
  const pad = { l: 64, r: 16, t: 16, b: 28 };

  const header = (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
      <b>{t('每周走势')}</b>
      <Segmented size="small" value={metric} onChange={(v) => setMetric(v as any)} options={[{ value: 'subs', label: t('订阅数') }, { value: 'views', label: t('总播放') }]} />
    </div>
  );

  if (data.length < 2) {
    return (
      <div>
        {header}
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('至少需要两周的快照才能画出走势，周更后自动生成')} />
      </div>
    );
  }

  const vals = data.map((p) => p[metric] as number);
  let min = Math.min(...vals);
  let max = Math.max(...vals);
  if (min === max) {
    min *= 0.99;
    max *= 1.01;
  }
  const x = (i: number) => pad.l + (i / (data.length - 1)) * (W - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - (v - min) / (max - min)) * (H - pad.t - pad.b);
  const line = data.map((p, i) => `${x(i).toFixed(1)},${y(p[metric] as number).toFixed(1)}`).join(' ');
  const area = `${pad.l},${H - pad.b} ${line} ${x(data.length - 1)},${H - pad.b}`;
  const ticks = [0, 0.5, 1].map((k) => min + (max - min) * k);
  const h = hover !== null ? data[hover] : null;
  const prev = hover !== null && hover > 0 ? data[hover - 1] : null;

  return (
    <div>
      {header}
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ direction: 'ltr' }} role="img" aria-label={t('每周走势图')} onMouseLeave={() => setHover(null)}>
        <defs>
          <linearGradient id="tc-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#4F46E5" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#4F46E5" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke="#EEF0F4" />
            <text x={pad.l - 8} y={y(v) + 4} textAnchor="end" fontSize="11" fill="#6B7285">{fmtCount(v, lang)}</text>
          </g>
        ))}
        <polygon points={area} fill="url(#tc-fill)" className="fade" />
        <polyline points={line} fill="none" stroke="#4F46E5" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" className="draw" />
        {data.map((p, i) => (
          <g key={p.week}>
            <rect x={x(i) - (W - pad.l - pad.r) / (data.length - 1) / 2} y={pad.t} width={(W - pad.l - pad.r) / (data.length - 1)} height={H - pad.t - pad.b} fill="transparent" onMouseEnter={() => setHover(i)} />
            {(i === 0 || i === data.length - 1 || i % Math.ceil(data.length / 6) === 0) && (
              <text x={x(i)} y={H - 8} textAnchor="middle" fontSize="11" fill="#6B7285">{p.week.replace(/^\d{4}-/, '')}</text>
            )}
          </g>
        ))}
        {h && (
          <g pointerEvents="none">
            <line x1={x(hover!)} x2={x(hover!)} y1={pad.t} y2={H - pad.b} stroke="#C9D0FF" />
            <circle cx={x(hover!)} cy={y(h[metric] as number)} r="5" fill="#fff" stroke="#4F46E5" strokeWidth="2.5" />
          </g>
        )}
      </svg>
      <div style={{ minHeight: 22, fontSize: 13 }} className="mute">
        {h ? (
          <>
            {h.week}{t('@colon')}<b style={{ color: '#0E1222' }}>{fmtCount(h[metric], lang)}</b>
            {prev && prev[metric] !== null && <span style={{ marginLeft: 8 }}>{t('较上周 {n}', { n: fmtGrowth((h[metric] as number) - (prev[metric] as number), lang) })}</span>}
          </>
        ) : (
          t('把鼠标移到图上查看每周数值')
        )}
      </div>
    </div>
  );
}
