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

export const MegaIcon = ({ size = 22 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1Z" />
    <path d="M15.5 8.5a5 5 0 0 1 0 7" />
    <path d="M18.5 5.5a9 9 0 0 1 0 13" />
  </svg>
);

/**
 * 广告位（招商中占位）。点击进入广告投放页。
 * variant：banner 横幅通栏（默认）；card 首页卡片位；rect 侧栏 300×250。
 */
export function AdSlot({ name, size, style, lang = 'zh', variant = 'banner' }: { name: string; size?: string; style?: React.CSSProperties; lang?: Lang; variant?: 'banner' | 'card' | 'rect' }) {
  const tr = (k: string) => translate(lang, k);
  return (
    <a href="/advertise" className={`ad-slot ad-${variant}`} style={style} aria-label={`${tr('广告')} · ${name}`}>
      <span className="ad-label">{tr('广告')}</span>
      <span className="ad-ic">
        <MegaIcon size={variant === 'rect' ? 28 : 22} />
      </span>
      <span className="ad-body">
        <span className="ad-eyebrow">{tr('广告位招商中')}</span>
        <b>{name}</b>
        <small>
          {size ? `${size} · ` : ''}
          {tr('按周售卖，排名不受广告影响')}
        </small>
      </span>
      <span className="ad-cta">
        {tr('预订广告位')} <span aria-hidden="true">→</span>
      </span>
    </a>
  );
}

/** 导航菜单下方的全站通栏广告位 */
export function AdBar({ lang = 'zh' }: { lang?: Lang }) {
  const tr = (k: string) => translate(lang, k);
  return (
    <div className="ad-bar" role="complementary" aria-label={tr('广告')}>
      <a href="/advertise" className="wrap ad-bar-in">
        <span className="ad-bar-tag">AD</span>
        <span className="ad-bar-txt">
          <b>{tr('在 TubeScope 推广你的频道或品牌')}</b>
          <span className="only-d"> · {tr('导航下方通栏，全站每个页面可见')}</span>
        </span>
        <span className="ad-bar-cta">
          {tr('了解投放')} <span aria-hidden="true">→</span>
        </span>
      </a>
    </div>
  );
}
