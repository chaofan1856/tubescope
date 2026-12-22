'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Avatar, Button, Drawer, Dropdown, Input } from 'antd';
import {
  AppstoreOutlined,
  DownOutlined,
  BarChartOutlined,
  OrderedListOutlined,
  HomeOutlined,
  MenuOutlined,
  PieChartOutlined,
  GlobalOutlined,
  TranslationOutlined,
  PlusCircleOutlined,
  RobotOutlined,
  SearchOutlined,
  SettingOutlined,
  SwapOutlined,
  UserOutlined
} from '@ant-design/icons';
import { LogoMark } from './Logo';
import { useT } from './LangProvider';
import { LANGS, type Lang } from '@/lib/i18n';

// 主导航；「专题榜」是下拉分组，收纳 AI 博主、中文博主与数据分布
type NavItem = { href: string; label: string; icon: React.ReactNode; desc?: string; color?: string };
const TOPICS: NavItem[] = [
  { href: '/ai', label: 'AI 博主', icon: <RobotOutlined />, desc: 'AI 资讯、工具测评、编程开发等频道', color: 'linear-gradient(135deg,#FF8A3D,#FF5C8A)' },
  { href: '/chinese', label: '中文博主', icon: <GlobalOutlined />, desc: '中国大陆、港澳台、东南亚及海外中文频道', color: 'linear-gradient(135deg,#E6303C,#FFB800)' },
  { href: '/distribution', label: '数据分布', icon: <PieChartOutlined />, desc: '订阅层级、国家、分类与语言的整体分布', color: '#4F46E5' }
];
const NAV: (NavItem | { group: string; icon: React.ReactNode; items: NavItem[] })[] = [
  { href: '/', label: '首页', icon: <HomeOutlined /> },
  { href: '/rank', label: '排行榜', icon: <BarChartOutlined /> },
  { group: '专题榜', icon: <AppstoreOutlined />, items: TOPICS },
  { href: '/top', label: '榜单大全', icon: <OrderedListOutlined /> },
  { href: '/compare', label: '对比', icon: <SwapOutlined /> }
];

// 菜单文字较长的语言：顶部搜索框收成图标，避免一行放不下
const LONG = new Set<Lang>(['es', 'fr', 'pt', 'ru', 'id']);

type User = { email: string; role: string; name?: string | null } | null;

export default function SiteHeader({ user }: { user: User }) {
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const t = useT();
  // 切换语言：写 cookie 后刷新服务端组件
  // 桌面、移动端各一个下拉，分开记录展开状态
  const [langOpen, setLangOpen] = useState(false);
  const [langOpenM, setLangOpenM] = useState(false);
  function switchLang(next: Lang) {
    setLangOpen(false);
    setLangOpenM(false);
    if (next === t.lang) return;
    document.cookie = `ts_lang=${next}; path=/; max-age=31536000; samesite=lax`;
    setOpen(false);
    // 网址里带 ?hl= 时，middleware 每次请求都会按它重写语言，所以要先把它去掉
    const url = new URL(window.location.href);
    if (url.searchParams.has('hl')) {
      url.searchParams.delete('hl');
      router.replace(url.pathname + url.search + url.hash);
    }
    router.refresh();
  }
  // 语言下拉：显示各语言的本地名称，当前语言高亮
  const langMenu = {
    items: LANGS.map((l) => ({ key: l.code, label: <span lang={l.code} dir={l.dir}>{l.name}</span> })),
    selectable: true,
    selectedKeys: [t.lang],
    onClick: ({ key }: { key: string }) => switchLang(key as Lang)
  };
  const curName = LANGS.find((l) => l.code === t.lang)?.name;
  const langBtn = (
    <Dropdown menu={langMenu} trigger={['click']} placement="bottomRight" open={langOpen} onOpenChange={setLangOpen}>
      <Button type="text" icon={<TranslationOutlined />} aria-label={t('语言')}>
        <span className="lang-name">{curName}</span> <DownOutlined style={{ fontSize: 10 }} />
      </Button>
    </Dropdown>
  );
  const isOn = (href: string) => (href === '/' ? path === '/' : path.startsWith(href));

  // 路由变化后关闭抽屉
  useEffect(() => setOpen(false), [path]);

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    setOpen(false);
    router.refresh();
    router.push('/');
  }

  function search(q: string) {
    q = q.trim();
    if (q) router.push(`/search?q=${encodeURIComponent(q)}`);
  }

  return (
    <header className={`site-header${LONG.has(t.lang) ? ' hd-long' : ''}`}>
      <div className="wrap inner">
        <Link href="/" className="logo">
          <LogoMark />
          <span className="logo-txt">TubeScope</span>
        </Link>
        <nav className="nav" aria-label={t('菜单')}>
          {NAV.map((n) =>
            'group' in n ? (
              <div key={n.group} className="nav-drop">
                <button type="button" className={n.items.some((i) => isOn(i.href)) ? 'on' : ''} aria-haspopup="true">
                  {t(n.group)} <DownOutlined style={{ fontSize: 10 }} />
                </button>
                <div className="nav-panel" role="menu">
                  {n.items.map((i) => (
                    <Link key={i.href} href={i.href} role="menuitem" className={isOn(i.href) ? 'cur' : ''}>
                      <span className="nav-ic" style={{ background: i.color }}>{i.icon}</span>
                      <span>
                        <b>{t(i.label)}</b>
                        {i.desc && <small>{t(i.desc)}</small>}
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            ) : (
              <Link key={n.href} href={n.href} className={`${isOn(n.href) ? 'on' : ''}${n.href === '/' ? ' nav-home' : ''}`}>
                {t(n.label)}
              </Link>
            )
          )}
        </nav>
        {path !== '/' && (
          <Input
            className="header-search"
            allowClear
            prefix={<SearchOutlined style={{ color: '#6B7285' }} />}
            placeholder={t('搜索频道、@handle')}
            style={{ flex: '0 1 280px', borderRadius: 12, background: '#F6F7FB' }}
            onPressEnter={(e) => search((e.target as HTMLInputElement).value)}
          />
        )}

        {/* 桌面端右侧 */}
        <div className="only-d" style={{ marginLeft: 'auto', display: 'flex', gap: 8, alignItems: 'center' }}>
          {langBtn}
          <Link href="/search" className="m-icon-btn search-ic" aria-label={t('搜索')}>
            <SearchOutlined />
          </Link>
          <Link href="/submit" className="submit-btn">
            <Button>{t('+ 提交收录')}</Button>
          </Link>
          {user ? (
            <Dropdown
              menu={{
                items: [
                  { key: 'account', label: <Link href="/account">{t('个人中心')}</Link> },
                  ...(user.role === 'ADMIN' ? [{ key: 'admin', label: <Link href="/admin">{t('管理后台')}</Link> }] : []),
                  { type: 'divider' as const },
                  { key: 'logout', label: t('退出登录'), onClick: logout }
                ]
              }}
            >
              <Avatar style={{ background: '#2438E8', cursor: 'pointer' }}>{(user.name || user.email)[0].toUpperCase()}</Avatar>
            </Dropdown>
          ) : (
            <>
              <Link href="/auth" className="login-btn">
                <Button type="text">{t('登录')}</Button>
              </Link>
              <Link href="/auth?tab=register">
                <Button type="primary">{t('免费注册')}</Button>
              </Link>
            </>
          )}
        </div>

        {/* 移动端右侧 */}
        <div className="only-m" style={{ marginLeft: 'auto', display: 'flex', gap: 8, alignItems: 'center' }}>
          <Dropdown menu={langMenu} trigger={['click']} placement="bottomRight" open={langOpenM} onOpenChange={setLangOpenM}>
            <button type="button" className="m-icon-btn" style={{ width: 'auto', padding: '0 10px', fontSize: 13, fontWeight: 700 }} aria-label={t('语言')}>
              {t.lang.toUpperCase()}
            </button>
          </Dropdown>
          <Link href="/search" className="m-icon-btn" aria-label={t('搜索')}>
            <SearchOutlined />
          </Link>
          <button type="button" className="m-icon-btn" aria-label={t('菜单')} onClick={() => setOpen(true)}>
            <MenuOutlined />
          </button>
        </div>
      </div>

      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        placement="right"
        width="82vw"
        title={
          <span className="logo" style={{ fontSize: 17 }}>
            <LogoMark size={24} />
            TubeScope
          </span>
        }
        styles={{ body: { padding: '4px 20px 24px' } }}
      >
        <Input
          allowClear
          size="large"
          prefix={<SearchOutlined style={{ color: '#6B7285' }} />}
          placeholder={t('搜索频道、@handle')}
          style={{ borderRadius: 12, margin: '12px 0 8px' }}
          onPressEnter={(e) => search((e.target as HTMLInputElement).value)}
        />
        <nav className="m-nav" aria-label={t('菜单')}>
          {NAV.map((n) =>
            'group' in n ? (
              <div key={n.group} className="m-group">
                <div className="m-group-t">{t(n.group)}</div>
                <div className="m-group-items">
                  {n.items.map((i) => (
                    <Link key={i.href} href={i.href} className={isOn(i.href) ? 'on' : ''}>
                      <span className="nav-ic" style={{ background: i.color }}>{i.icon}</span>
                      {t(i.label)}
                    </Link>
                  ))}
                </div>
              </div>
            ) : (
              <Link key={n.href} href={n.href} className={isOn(n.href) ? 'on' : ''}>
                {n.icon}
                {t(n.label)}
              </Link>
            )
          )}
          <Link href="/submit" className={isOn('/submit') ? 'on' : ''}>
            <PlusCircleOutlined />
            {t('提交收录 / 认领频道')}
          </Link>
          {user && (
            <Link href="/account" className={isOn('/account') ? 'on' : ''}>
              <UserOutlined />
              {t('个人中心')}
            </Link>
          )}
          {user?.role === 'ADMIN' && (
            <Link href="/admin">
              <SettingOutlined />
              {t('管理后台')}
            </Link>
          )}
        </nav>
        <div style={{ marginTop: 24, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {user ? (
            <>
              <span className="mute" style={{ fontSize: 13 }}>{t('已登录：{email}', { email: user.email })}</span>
              <Button block size="large" onClick={logout}>
                {t('退出登录')}
              </Button>
            </>
          ) : (
            <>
              <Link href="/auth?tab=register">
                <Button block size="large" type="primary">
                  {t('免费注册')}
                </Button>
              </Link>
              <Link href="/auth">
                <Button block size="large">
                  {t('登录')}
                </Button>
              </Link>
            </>
          )}
        </div>
      </Drawer>
    </header>
  );
}
