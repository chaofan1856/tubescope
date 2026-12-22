import Link from 'next/link';
import { Lang, translate, localeOf } from '@/lib/i18n';

/** 横向条形列表：用于国家、分类、订阅层级的分布 */
export default function BarList({ items, color = '#2438E8', lang = 'zh' }: { items: { label: string; value: number; href?: string }[]; color?: string; lang?: Lang }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  const total = items.reduce((s, i) => s + i.value, 0) || 1;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {items.map((it, idx) => {
        const row = (
          <div className="bar-row" style={{ display: 'grid', gridTemplateColumns: '120px minmax(0,1fr) 120px', gap: 12, alignItems: 'center', fontSize: 14, color: '#0E1222' }}>
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{it.label}</span>
            <span style={{ height: 10, borderRadius: 5, background: '#EEF0F5', overflow: 'hidden' }}>
              <span className="grow" style={{ display: 'block', height: '100%', width: `${Math.max(1, (it.value / max) * 100)}%`, background: color, borderRadius: 5, animationDelay: `${idx * 0.04}s` }} />
            </span>
            <span className="num" style={{ textAlign: 'right' }}>
              <b>{it.value.toLocaleString(localeOf(lang))}</b>
              <span className="mute" style={{ fontSize: 12, marginLeft: 6 }}>{((it.value / total) * 100).toFixed(1)}%</span>
            </span>
          </div>
        );
        return it.href ? (
          <Link key={it.label} href={it.href} prefetch={false} style={{ display: 'block', borderRadius: 8 }}>
            {row}
          </Link>
        ) : (
          <div key={it.label}>{row}</div>
        );
      })}
      {!items.length && <span className="mute">{translate(lang, '暂无数据')}</span>}
    </div>
  );
}
