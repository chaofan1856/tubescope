'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useT } from './LangProvider';
import { BarChartOutlined, HomeOutlined, PieChartOutlined, RobotOutlined, UserOutlined } from '@ant-design/icons';

/** H5 底部标签栏，仅在窄屏显示 */
export default function MobileTabBar({ loggedIn }: { loggedIn: boolean }) {
  const path = usePathname();
  const t = useT();
  const tabs = [
    { href: '/', label: '首页', icon: <HomeOutlined />, on: path === '/' },
    { href: '/rank', label: '排行', icon: <BarChartOutlined />, on: path.startsWith('/rank') || path.startsWith('/channel') },
    { href: '/ai', label: '专题', icon: <RobotOutlined />, on: path.startsWith('/ai') || path.startsWith('/chinese') },
    { href: '/distribution', label: '分布', icon: <PieChartOutlined />, on: path.startsWith('/distribution') },
    { href: loggedIn ? '/account' : '/auth', label: loggedIn ? '我的' : '登录', icon: <UserOutlined />, on: path.startsWith('/account') || path.startsWith('/auth') }
  ];
  return (
    <nav className="tabbar only-m" aria-label={t('菜单')}>
      {tabs.map((tab) => (
        <Link key={tab.href + tab.label} href={tab.href} className={tab.on ? 'on' : ''}>
          {tab.icon}
          <span>{t(tab.label)}</span>
        </Link>
      ))}
    </nav>
  );
}
