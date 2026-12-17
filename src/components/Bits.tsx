// 不依赖客户端状态的小组件，服务端和客户端都能用
import { avatarColor } from '@/lib/constants';
import { Lang, translate } from '@/lib/i18n';

export function ChannelAvatar({ title, src, size = 38 }: { title: string; src?: string | null; size?: number }) {
  const style: React.CSSProperties = {
    width: size,
    height: size,
    borderRadius: Math.round(size / 3),
    flex: 'none',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: 700,
    fontSize: Math.round(size * 0.4),
    color: '#fff',
    background: avatarColor(title),
    overflow: 'hidden'
  };
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt="" width={size} height={size} style={{ ...style, objectFit: 'cover' }} loading="lazy" referrerPolicy="no-referrer" />;
  }
  return <span style={style}>{(title.trim()[0] || '?').toUpperCase()}</span>;
}

export function RankBadge({ n }: { n: number }) {
  const cls = n === 1 ? 'rk g1' : n === 2 ? 'rk g2' : n === 3 ? 'rk g3' : 'rk';
  return <span className={cls}>{n}</span>;
}

/** 迷你走势：少于两个数据点时显示提示 */
export function Sparkline({ data, width = 96, height = 28, color = '#12A150', lang = 'zh' }: { data: number[]; width?: number; height?: number; color?: string; lang?: Lang }) {
  if (!data || data.length < 2) return <span style={{ fontSize: 12, color: '#9AA1B4' }}>{translate(lang, '数据积累中')}</span>;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const span = max - min || 1;
  const pts = data.map((v, i) => `${((i / (data.length - 1)) * width).toFixed(1)},${(height - 3 - ((v - min) / span) * (height - 6)).toFixed(1)}`).join(' ');
  const up = data[data.length - 1] >= data[0];
  return (
    <svg className="sp" width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <polyline points={pts} fill="none" stroke={up ? color : '#C2361A'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function AdSlot({ name, size, style, lang = 'zh' }: { name: string; size?: string; style?: React.CSSProperties; lang?: Lang }) {
  return (
    <a href="/pricing#ads" className="ad-slot" style={style}>
      <span className="ad-label">{translate(lang, '广告')}</span>
      <span style={{ width: 48, height: 48, borderRadius: 14, background: '#E6E9F0', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: '#5B6275', flex: 'none' }}>AD</span>
      <span>
        <b style={{ display: 'block', color: '#0E1222' }}>{name}</b>
        <span style={{ fontSize: 13 }}>{size ? `${size} · ` : ''}{translate(lang, '广告位招商中，按周售卖')}</span>
      </span>
    </a>
  );
}
