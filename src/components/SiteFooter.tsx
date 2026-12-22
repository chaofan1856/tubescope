import Link from 'next/link';
import { LogoMark } from './Logo';
import { getT } from '@/lib/i18n/server';

export default function SiteFooter() {
  const t = getT();
  return (
    <footer className="site-footer">
      {/* 蜜罐：对人不可见、robots.txt 禁止抓取；访问它的程序会被临时封禁 */}
      <a href="/hp/links" className="hp-link" rel="nofollow" tabIndex={-1} aria-hidden="true">links</a>
      <div className="wrap footer-grid" style={{ display: 'grid', gridTemplateColumns: '2fr repeat(3, minmax(0, 1fr))', gap: 24, paddingTop: 32, paddingBottom: 24 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, maxWidth: 360 }}>
          <span className="logo">
            <LogoMark />
            TubeScope
          </span>
          <span>{t('收录订阅 5 万以上的 YouTube 频道，每日更新排名与增长数据。')}</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <b>{t('产品')}</b>
          <Link href="/rank">{t('排行榜')}</Link>
          <Link href="/top">{t('榜单大全')}</Link>
          <Link href="/compare">{t('频道对比')}</Link>
          <Link href="/distribution">{t('数据分布')}</Link>
          <Link href="/ai">{t('AI 博主')}</Link>
          <Link href="/chinese">{t('中文博主')}</Link>
          <Link href="/search">{t('搜索')}</Link>
          <Link href="/methodology">{t('数据说明')}</Link>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <b>{t('账户')}</b>
          <Link href="/auth">{t('登录 / 注册')}</Link>
          <Link href="/account">{t('个人中心')}</Link>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <b>{t('合作')}</b>
          <Link href="/submit">{t('提交收录')}</Link>
          <Link href="/submit?type=CLAIM">{t('认领频道')}</Link>
          <Link href="/advertise">{t('广告投放')}</Link>
        </div>
      </div>
      <div className="wrap foot-bottom" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12, paddingTop: 14, paddingBottom: 20, borderTop: '1px solid #E5E7EB', fontSize: 12 }}>
        <span>{t('数据来自 YouTube Data API 公开统计；订阅数为 3 位有效数字的公开值')}</span>
        <span>© {new Date().getFullYear()} TubeScope</span>
      </div>
    </footer>
  );
}
