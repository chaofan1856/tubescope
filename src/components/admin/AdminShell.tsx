'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Badge, Drawer, Grid, Layout, Menu, Space, Typography } from 'antd';
import {
  AuditOutlined,
  CloudSyncOutlined,
  DashboardOutlined,
  GlobalOutlined,
  MenuOutlined,
  MailOutlined,
  NotificationOutlined,
  PartitionOutlined,
  SearchOutlined,
  YoutubeOutlined
} from '@ant-design/icons';
import { LogoMark } from '../Logo';

const ITEMS = [
  { key: '/admin', icon: <DashboardOutlined />, label: '概览与访问统计' },
  { key: '/admin/channels', icon: <YoutubeOutlined />, label: '频道管理' },
  { key: '/admin/submissions', icon: <AuditOutlined />, label: '收录审核' },
  { key: '/admin/taxonomy', icon: <PartitionOutlined />, label: '分类与国家' },
  { key: '/admin/jobs', icon: <CloudSyncOutlined />, label: '采集任务' },
  { key: '/admin/email', icon: <MailOutlined />, label: '邮件 · Resend' },
  { key: '/admin/ads', icon: <NotificationOutlined />, label: '广告管理' },
  { key: '/admin/seo', icon: <SearchOutlined />, label: 'SEO 设置' }
];

export default function AdminShell({ email, pending, children }: { email: string; pending: number; children: React.ReactNode }) {
  const path = usePathname();
  const active = ITEMS.filter((i) => (i.key === '/admin' ? path === '/admin' : path.startsWith(i.key))).map((i) => i.key);
  const screens = Grid.useBreakpoint();
  // 首次渲染时 screens 为空，按桌面处理，避免服务端与客户端不一致
  const mobile = screens.lg === false;
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);

  const brand = (
    <Link href="/admin" style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '18px 20px', color: '#fff', fontWeight: 700, fontSize: 16 }}>
      <LogoMark size={26} />
      TubeScope 后台
    </Link>
  );
  const menu = (
    <Menu
      theme="dark"
      mode="inline"
      selectedKeys={active}
      items={ITEMS.map((i) => ({
        key: i.key,
        icon: i.icon,
        label: (
          <Link href={i.key}>
            {i.label}
            {i.key === '/admin/submissions' && pending > 0 && <span style={{ marginLeft: 8, padding: '0 6px', borderRadius: 8, background: '#FF5A36', fontSize: 12 }}>{pending}</span>}
          </Link>
        )
      }))}
    />
  );
  const title = ITEMS.find((i) => active.includes(i.key))?.label;

  return (
    <Layout style={{ minHeight: '100vh' }}>
      {!mobile && <Layout.Sider width={220}>{brand}{menu}</Layout.Sider>}
      <Drawer open={mobile && open} onClose={() => setOpen(false)} placement="left" width={248} closable={false} styles={{ body: { padding: 0, background: '#001529' } }}>
        {brand}
        {menu}
      </Drawer>
      <Layout style={{ minWidth: 0 }}>
        <Layout.Header style={{ display: 'flex', alignItems: 'center', gap: 12, padding: mobile ? '0 12px' : '0 24px', borderBottom: '1px solid #f0f0f0', position: 'sticky', top: 0, zIndex: 20 }}>
          {mobile && (
            <>
              <Badge dot={pending > 0} offset={[-4, 4]}>
                <button type="button" className="m-icon-btn" aria-label="后台菜单" onClick={() => setOpen(true)}>
                  <MenuOutlined />
                </button>
              </Badge>
              <b style={{ fontSize: 16 }}>{title}</b>
            </>
          )}
          <Space size="large" style={{ marginLeft: 'auto' }}>
            <Link href="/" target="_blank">
              <GlobalOutlined /> {mobile ? '前台' : '查看前台'}
            </Link>
            {!mobile && <Typography.Text type="secondary">{email}</Typography.Text>}
          </Space>
        </Layout.Header>
        <Layout.Content style={{ padding: mobile ? 12 : 24, background: '#F5F6FA', minWidth: 0 }}>{children}</Layout.Content>
      </Layout>
    </Layout>
  );
}
