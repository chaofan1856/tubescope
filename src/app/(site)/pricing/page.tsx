import Link from 'next/link';
import { getResendConfig } from '@/lib/settings';
import { pageMeta } from '@/lib/seo';
import { getT } from '@/lib/i18n/server';

export async function generateMetadata() {
  return pageMeta('pricing', {}, '/pricing');
}

// 文案为中文原文，渲染时按语言翻译
const PLANS = [
  { name: '免费', price: '¥0', desc: '浏览全部榜单', items: ['全部排行榜与筛选', '频道详情与 12 周走势', '收藏 20 个频道', '每周邮件周报'], cta: '免费注册', href: '/auth?tab=register' },
  { name: '专业版', price: '价格待定', desc: '适合运营与研究', items: ['导出 CSV（每次最多 1,000 条）', '完整历史走势', '收藏不限量、保存筛选条件', '订阅增长提醒', '无广告浏览'], cta: '即将开放', href: '', hot: true },
  { name: '团队版', price: '价格待定', desc: '适合机构与品牌方', items: ['专业版全部功能', '多成员共享收藏', 'API 访问', '数据定制与发票'], cta: '联系我们', href: 'contact' }
];

const ADS = [
  ['首页推荐位', '首页首屏下方 2 个卡片位', '按周'],
  ['排行榜通栏', '排行榜筛选区下方，1200×90', '按周'],
  ['详情页侧栏', '所有频道详情页右侧，300×250', '按周'],
  ['AI 专题赞助', 'AI 博主榜顶部通栏', '按周'],
  ['中文博主专题赞助', '中文博主榜顶部通栏', '按周'],
  ['周报邮件赞助', '每周周报邮件底部', '按期']
];

export default async function PricingPage() {
  const t = getT();
  // 「联系我们」用后台配置的回复邮箱；未配置时显示为即将开放
  const replyTo = (await getResendConfig()).replyTo;
  const hrefOf = (h: string) => (h === 'contact' ? (replyTo ? `mailto:${replyTo}?subject=${encodeURIComponent(t('TubeScope 团队版咨询'))}` : '') : h);
  return (
    <main className="wrap" style={{ display: 'flex', flexDirection: 'column', gap: 40, paddingTop: 40 }}>
      <header className="rise" style={{ textAlign: 'center' }}>
        <h1 className="h1">{t('会员方案')}</h1>
        <p className="sub">{t('榜单永久免费浏览；会员解锁导出、完整历史和无广告。价格待定，开放前会邮件通知注册用户。')}</p>
      </header>
      <section className="grid-3">
        {PLANS.map((p, i) => (
          <div key={p.name} className="card lift rise" style={{ padding: 28, display: 'flex', flexDirection: 'column', gap: 14, animationDelay: `${i * 0.08}s`, ...(p.hot ? { borderColor: '#2438E8', boxShadow: '0 20px 40px -24px rgba(36,56,232,.6)' } : {}) }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <b style={{ fontSize: 18 }}>{t(p.name)}</b>
              {p.hot && <span style={{ fontSize: 12, padding: '2px 8px', borderRadius: 6, background: '#EEF0FF', color: '#1D2DC0', fontWeight: 600 }}>{t('推荐')}</span>}
            </div>
            <div className="big">{t(p.price)}</div>
            <div className="mute">{t(p.desc)}</div>
            <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 2, fontSize: 14, flex: 1 }}>
              {p.items.map((it) => (
                <li key={it}>{t(it)}</li>
              ))}
            </ul>
            {hrefOf(p.href) ? (
              <Link href={hrefOf(p.href)} style={{ textAlign: 'center', padding: '10px 0', borderRadius: 10, fontWeight: 600, background: p.hot ? '#2438E8' : '#F1F3F8', color: p.hot ? '#fff' : '#0E1222' }}>
                {t(p.cta)}
              </Link>
            ) : (
              <span style={{ textAlign: 'center', padding: '10px 0', borderRadius: 10, fontWeight: 600, background: '#2438E8', color: '#fff', opacity: 0.6 }}>{p.href === 'contact' ? t('即将开放') : t(p.cta)}</span>
            )}
          </div>
        ))}
      </section>

      <section id="ads" className="card rise" style={{ padding: 28 }}>
        <h2 className="h2">{t('广告投放')}</h2>
        <p className="sub" style={{ marginBottom: 18 }}>{t('共 6 个广告位，按周售卖，价格待定。榜单列表内不插入广告，排名不受广告影响。')}</p>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {ADS.map(([a, b, c], i) => (
            <div key={a} className="ad-row" style={{ display: 'grid', gridTemplateColumns: '160px minmax(0,1fr) 80px', gap: 12, padding: '14px 0', borderTop: i ? '1px solid #EEF0F4' : 0, fontSize: 14 }}>
              <b>{t(a)}</b>
              <span className="mute">{t(b)}</span>
              <span style={{ textAlign: 'right' }}>{t(c)}</span>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
