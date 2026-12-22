import Link from 'next/link';
import { cdb } from '@/lib/cache';
import { pageMeta } from '@/lib/seo';
import { getResendConfig } from '@/lib/settings';
import { getT } from '@/lib/i18n/server';
import { topSitemapPaths } from '@/lib/top';
import PageHead from '@/components/PageHead';
import { localeOf } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  return pageMeta('advertise', {}, '/advertise');
}

type Pos = 'top' | 'home' | 'list' | 'detailTop' | 'detailSide' | 'topic' | 'mail';

// 文案为中文原文，渲染时按语言翻译
const SLOTS: { name: string; where: string; size: string; unit: string; pos: Pos }[] = [
  { name: '导航下方通栏', where: '全站每个页面的导航菜单下方，进站第一眼可见', size: '1200×60 · 手机 750×120', unit: '按周', pos: 'top' },
  { name: '首页推荐位', where: '首页首屏下方 2 个卡片位，适合推广频道', size: '2 个 · 600×160', unit: '按周', pos: 'home' },
  { name: '排行榜通栏', where: '排行榜与各国家、分类榜单的列表上方', size: '1200×90 · 手机 750×200', unit: '按周', pos: 'list' },
  { name: '频道详情页通栏', where: '所有频道详情页标题下方，紧邻核心数据', size: '728×90 · 手机 750×200', unit: '按周', pos: 'detailTop' },
  { name: '详情页侧栏', where: '所有频道详情页右侧，与增长走势并列', size: '300×250', unit: '按周', pos: 'detailSide' },
  { name: '专题榜赞助', where: 'AI 博主榜、中文博主榜顶部通栏', size: '1200×90 · 手机 750×200', unit: '按周', pos: 'topic' },
  { name: '周报邮件赞助', where: '每周订阅周报邮件底部', size: '600×120', unit: '按期', pos: 'mail' }
];

/** 广告位在页面中的位置示意 */
function Mock({ pos }: { pos: Pos }) {
  const hl = (x: number, y: number, w: number, h: number) => <rect x={x} y={y} width={w} height={h} rx="2.5" fill="url(#adg)" />;
  const block = (x: number, y: number, w: number, h: number, k: string) => <rect key={k} x={x} y={y} width={w} height={h} rx="2" fill="#DDE1EC" />;
  return (
    <svg viewBox="0 0 160 100" aria-hidden="true">
      <defs>
        <linearGradient id="adg" x1="0" x2="1">
          <stop offset="0" stopColor="#7C5CFF" />
          <stop offset=".55" stopColor="#FF5C8A" />
          <stop offset="1" stopColor="#FFB800" />
        </linearGradient>
      </defs>
      {pos === 'mail' ? (
        <>
          <rect x="38" y="4" width="84" height="92" rx="5" fill="#fff" stroke="#E2E5EE" />
          {block(46, 12, 40, 6, 'a')}
          {block(46, 24, 68, 4, 'b')}
          {block(46, 32, 68, 4, 'c')}
          {block(46, 40, 52, 4, 'd')}
          {block(46, 52, 68, 14, 'e')}
          {hl(46, 74, 68, 14)}
        </>
      ) : (
        <>
          <rect x="1" y="1" width="158" height="98" rx="6" fill="#fff" stroke="#E2E5EE" />
          <rect x="1" y="1" width="158" height="10" rx="6" fill="#C9CEDC" />
          <rect x="1" y="6" width="158" height="5" fill="#C9CEDC" />
          {pos === 'top' && hl(1, 11, 158, 6)}
          {pos === 'detailTop' || pos === 'detailSide' ? (
            <>
              {block(6, 22, 104, 10, 'h')}
              {pos === 'detailTop' ? hl(6, 36, 104, 9) : block(6, 36, 104, 9, 'x')}
              {block(6, 49, 104, 30, 'c')}
              {pos === 'detailSide' ? hl(116, 22, 38, 34) : block(116, 22, 38, 34, 's')}
              {block(116, 60, 38, 19, 's2')}
            </>
          ) : pos === 'home' ? (
            <>
              <rect x="1" y={17} width="158" height="22" fill="#E3E6EF" />
              {hl(6, 44, 46, 16)}
              {hl(57, 44, 46, 16)}
              {block(108, 44, 46, 16, 'p')}
              {block(6, 66, 148, 26, 'l')}
            </>
          ) : (
            <>
              <rect x="1" y={pos === 'top' ? 17 : 11} width="158" height="16" fill="#E3E6EF" />
              {pos === 'list' || pos === 'topic' ? hl(6, 34, 148, 9) : block(6, 34, 148, 9, 'f')}
              {block(6, 47, 148, 8, 'r1')}
              {block(6, 58, 148, 8, 'r2')}
              {block(6, 69, 148, 8, 'r3')}
              {block(6, 80, 148, 8, 'r4')}
            </>
          )}
        </>
      )}
    </svg>
  );
}

export default async function AdvertisePage() {
  const t = getT();
  const loc = localeOf(t.lang);
  const [channels, countries, lists, replyTo] = await Promise.all([
    cdb.channel.count({ where: { status: 'ACTIVE' } }),
    cdb.channel.groupBy({ by: ['countryCode'], where: { status: 'ACTIVE', countryCode: { not: null } } }).then((r) => r.length),
    topSitemapPaths().then((p) => p.length),
    getResendConfig().then((c) => c.replyTo)
  ]);
  const mail = replyTo ? `mailto:${replyTo}?subject=${encodeURIComponent(t('TubeScope 广告投放咨询'))}` : '';
  const stats: [string, string][] = [
    [t('收录频道'), channels.toLocaleString(loc)],
    [t('覆盖国家/地区'), countries.toLocaleString(loc)],
    [t('可收录的榜单页'), lists.toLocaleString(loc)],
    [t('数据更新'), t('每天')]
  ];

  return (
    <>
      <PageHead
        crumbs={<Link href="/">{t('首页')}</Link>}
        title={t('广告投放')}
        sub={t('TubeScope 全部功能免费使用，网站靠广告维持运营。广告只出现在固定广告位，不插入榜单列表，也不影响任何排名。')}
      />
      <main className="wrap" style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
        <section className="card kpi-grid adv-stats overlap rise">
          {stats.map(([k, v]) => (
            <div key={k}>
              <div className="k">{k}</div>
              <div className="v">{v}</div>
            </div>
          ))}
        </section>

        <section style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="sec-head">
            <div>
              <h2 className="h2">{t('广告位')}</h2>
              <p className="sub">{t('共 {n} 种广告位，价格按位置和周期报价。', { n: SLOTS.length })}</p>
            </div>
          </div>
          <div className="adv-grid">
            {SLOTS.map((s, i) => (
              <article key={s.name} className="card lift adv-card rise" style={{ animationDelay: `${i * 0.05}s` }}>
                <div className="mock">
                  <Mock pos={s.pos} />
                </div>
                <h3>{t(s.name)}</h3>
                <p>{t(s.where)}</p>
                <div className="adv-meta">
                  <span>{t(s.size)}</span>
                  <span>{t(s.unit)}</span>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="hero adv-cta rise">
          <div style={{ position: 'relative' }}>
            <b style={{ fontSize: 22 }}>{t('预订广告位')}</b>
            <p style={{ margin: '6px 0 0', color: 'var(--mut)' }}>{t('告诉我们想投放的位置、周期和推广内容，我们会回复报价和可预订的档期。')}</p>
          </div>
          {mail ? (
            <a href={mail} className="btn-grad" style={{ position: 'relative' }}>{t('邮件咨询')}</a>
          ) : (
            <span className="btn-ghost" style={{ position: 'relative', opacity: 0.7 }}>{t('联系方式即将公布')}</span>
          )}
        </section>
      </main>
    </>
  );
}
