import Link from 'next/link';

// 轻量图表（纯 SVG / CSS，服务端渲染，无需图表库）

export const PALETTE = ['#5B7CFF', '#A66BFF', '#FF5C8A', '#FF8A3D', '#14B8A6', '#F5B400', '#3BA7F5', '#8E95AE'];

const pct = (v: number, total: number) => (total > 0 ? (v / total) * 100 : 0);
export const fmtShare = (v: number, total: number) => `${pct(v, total).toFixed(1)}%`;

/** 环形图：中心显示总数，右侧图例 */
export function Donut({ items, center, sub, size = 168 }: { items: { label: string; value: number; color?: string }[]; center: string; sub?: string; size?: number }) {
  const total = items.reduce((s, i) => s + i.value, 0);
  const r = 15.9155; // 周长 100
  let acc = 0;
  return (
    <div className="donut">
      <div style={{ position: 'relative', width: size, height: size, flex: 'none' }}>
        <svg viewBox="0 0 42 42" width={size} height={size} style={{ transform: 'rotate(-90deg)' }} aria-hidden="true">
          <circle cx="21" cy="21" r={r} fill="none" stroke="#EEF0F6" strokeWidth="5" />
          {total > 0 &&
            items.map((it, i) => {
              const p = pct(it.value, total);
              const el = <circle key={it.label} className="donut-seg" cx="21" cy="21" r={r} fill="none" stroke={it.color || PALETTE[i % PALETTE.length]} strokeWidth="5" strokeDasharray={`${Math.max(0, p - 0.6)} ${100 - Math.max(0, p - 0.6)}`} strokeDashoffset={-acc} style={{ animationDelay: `${i * 0.08}s` }} />;
              acc += p;
              return el;
            })}
        </svg>
        <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>
          <b className="num" style={{ fontSize: 24, letterSpacing: '-.02em' }}>{center}</b>
          {sub && <span className="mute" style={{ fontSize: 12 }}>{sub}</span>}
        </div>
      </div>
      <ul className="legend">
        {items.map((it, i) => (
          <li key={it.label}>
            <i style={{ background: it.color || PALETTE[i % PALETTE.length] }} />
            <span>{it.label}</span>
            <b className="num">{fmtShare(it.value, total)}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** 双指标对比条：频道数占比 vs 订阅数占比（看集中度） */
export function DualBars({ rows, aLabel, bLabel, fmtA, fmtB }: { rows: { label: string; a: number; b: number; href?: string }[]; aLabel: string; bLabel: string; fmtA: (n: number) => string; fmtB: (n: number) => string }) {
  const ta = rows.reduce((s, r) => s + r.a, 0);
  const tb = rows.reduce((s, r) => s + r.b, 0);
  const max = Math.max(1, ...rows.map((r) => Math.max(pct(r.a, ta), pct(r.b, tb))));
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <div className="dual-legend">
        <span><i style={{ background: '#5B7CFF' }} />{aLabel}</span>
        <span><i style={{ background: '#FF5C8A' }} />{bLabel}</span>
      </div>
      {rows.map((r, idx) => {
        const body = (
          <div className="dual-row">
            <span className="dl">{r.label}</span>
            <span className="dbars">
              <span className="track"><span className="grow" style={{ width: `${(pct(r.a, ta) / max) * 100}%`, background: 'linear-gradient(90deg,#5B7CFF,#8FA5FF)', animationDelay: `${idx * 0.04}s` }} /></span>
              <span className="track"><span className="grow" style={{ width: `${(pct(r.b, tb) / max) * 100}%`, background: 'linear-gradient(90deg,#FF5C8A,#FF9A6B)', animationDelay: `${idx * 0.04 + 0.1}s` }} /></span>
            </span>
            <span className="dv num">
              <span>{fmtA(r.a)} <em>{fmtShare(r.a, ta)}</em></span>
              <span>{fmtB(r.b)} <em>{fmtShare(r.b, tb)}</em></span>
            </span>
          </div>
        );
        return r.href ? <Link key={r.label} href={r.href} className="dual-link">{body}</Link> : <div key={r.label}>{body}</div>;
      })}
    </div>
  );
}

/** 竖向直方图 */
export function Histogram({ items, color = 'var(--grad)', empty, fmt }: { items: { label: string; value: number }[]; color?: string; empty: string; fmt: (n: number) => string }) {
  const max = Math.max(0, ...items.map((i) => i.value));
  const total = items.reduce((s, i) => s + i.value, 0);
  if (!total) return <div className="chart-empty">{empty}</div>;
  return (
    <div className="hist">
      {items.map((it, i) => (
        <div key={it.label} className="hist-col" title={`${it.label}: ${fmt(it.value)}`}>
          <span className="hist-v num">{fmtShare(it.value, total)}</span>
          <span className="hist-bar">
            <span className="grow-y" style={{ height: `${max ? Math.max(2, (it.value / max) * 100) : 0}%`, background: color, animationDelay: `${i * 0.06}s` }} />
          </span>
          <span className="hist-l">{it.label}</span>
        </div>
      ))}
    </div>
  );
}

/** 覆盖率进度条 */
export function Meter({ label, value, total, hint }: { label: string; value: number; total: number; hint?: string }) {
  const p = pct(value, total);
  const color = p >= 80 ? 'linear-gradient(90deg,#14B8A6,#5BE0B0)' : p >= 40 ? 'linear-gradient(90deg,#5B7CFF,#A66BFF)' : 'linear-gradient(90deg,#FF8A3D,#FF5C8A)';
  return (
    <div className="meter">
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 13 }}>
        <span>{label}</span>
        <b className="num">{p.toFixed(1)}%</b>
      </div>
      <span className="track"><span className="grow" style={{ width: `${p}%`, background: color }} /></span>
      {hint && <span className="mute" style={{ fontSize: 12 }}>{hint}</span>}
    </div>
  );
}
