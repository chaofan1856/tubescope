'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { App, Avatar, Button, Card, Empty, List, Switch, Table, Tabs, Tag } from 'antd';
import RankTable, { RankRow } from './RankTable';
import { fmtDate } from '@/lib/format';
import { useT } from './LangProvider';

const TYPE: Record<string, string> = { ADD: '收录', CLAIM: '认领', CORRECTION: '纠错' };
const STATUS: Record<string, [string, string]> = { PENDING: ['审核中', 'processing'], APPROVED: ['已通过', 'success'], REJECTED: ['未通过', 'error'] };

export default function AccountView({ user, favorites, filters, submissions }: { user: any; favorites: RankRow[]; filters: any[]; submissions: any[] }) {
  const router = useRouter();
  const { message } = App.useApp();
  const t = useT();
  const [prefs, setPrefs] = useState({ weeklyDigest: user.weeklyDigest, alertThreshold: user.alertThreshold, alertFilters: user.alertFilters, marketing: user.marketing });

  async function savePref(key: string, value: boolean) {
    const next = { ...prefs, [key]: value };
    setPrefs(next);
    const r = await fetch('/api/account/prefs', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify(next) });
    if (r.ok) message.success(t('已保存'));
    else message.error(t('保存失败'));
  }

  async function removeFilter(id: string) {
    await fetch(`/api/saved-filters?id=${id}`, { method: 'DELETE' });
    router.refresh();
  }

  const PREFS: [string, string, string][] = [
    ['weeklyDigest', '每周周报', '每周一发送你收藏频道的订阅变化'],
    ['alertThreshold', '里程碑提醒', '收藏的频道跨过 100 万、1000 万等整数关口时提醒'],
    ['alertFilters', '筛选条件新增提醒', '保存的筛选条件有新频道进入时提醒'],
    ['marketing', '产品动态', '新功能、会员开放等通知']
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <Card className="rise" style={{ borderRadius: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
          <Avatar size={56} style={{ background: '#2438E8', fontSize: 22 }}>{(user.name || user.email)[0].toUpperCase()}</Avatar>
          <div style={{ flex: 1 }}>
            <b style={{ fontSize: 18 }}>{user.name || user.email}</b>
            <div className="mute" style={{ fontSize: 13 }}>
              {user.email} · {t('注册于 {date}', { date: fmtDate(user.createdAt) })}
            </div>
          </div>
          <Tag color={user.plan === 'free' ? 'default' : 'blue'}>{user.plan === 'free' ? t('免费用户') : t('会员用户')}</Tag>
          <Link href="/pricing"><Button>{t('了解会员')}</Button></Link>
        </div>
      </Card>
      <Card className="rise" style={{ borderRadius: 18 }} styles={{ body: { paddingTop: 8 } }}>
        <Tabs
          items={[
            {
              key: 'fav',
              label: t('收藏的频道 {n}', { n: favorites.length }),
              children: favorites.length ? <RankTable rows={favorites} favorites={favorites.map((f) => f.id)} loggedIn /> : <Empty description={<span>{t('还没有收藏，去 {link} 看看').split('{link}').map((part, i) => (i ? [<Link key={i} href="/rank">{t('排行榜')}</Link>, part] : part))}</span>} />
            },
            {
              key: 'filters',
              label: t('保存的筛选 {n}', { n: filters.length }),
              children: (
                <List
                  locale={{ emptyText: t('在排行榜页点击「保存筛选条件」即可保存') }}
                  dataSource={filters}
                  renderItem={(f) => (
                    <List.Item actions={[<Link key="o" href={`/rank?${f.query}`}>{t('打开')}</Link>, <a key="d" onClick={() => removeFilter(f.id)}>{t('删除')}</a>]}>
                      <List.Item.Meta title={f.name} description={<code style={{ fontSize: 12 }}>{decodeURIComponent(f.query) || t('（全部）')}</code>} />
                    </List.Item>
                  )}
                />
              )
            },
            {
              key: 'subs',
              label: t('我的提交 {n}', { n: submissions.length }),
              children: (
                <Table
                  rowKey="id"
                  dataSource={submissions}
                  pagination={false}
                  scroll={{ x: 640 }}
                  locale={{ emptyText: <span>{t('暂无提交，{link}').split('{link}').map((part, i) => (i ? [<Link key={i} href="/submit">{t('提交收录')}</Link>, part] : part))}</span> }}
                  columns={[
                    { title: t('类型'), dataIndex: 'type', width: 80, render: (v) => t(TYPE[v] || v) },
                    { title: t('频道'), dataIndex: 'channelUrl', ellipsis: true },
                    { title: t('状态'), dataIndex: 'status', width: 100, render: (s) => <Tag color={STATUS[s][1]}>{t(STATUS[s][0])}</Tag> },
                    { title: t('审核说明'), dataIndex: 'reviewNote', render: (v) => v || '—' },
                    { title: t('提交时间'), dataIndex: 'createdAt', width: 120, render: (d) => fmtDate(d) }
                  ]}
                />
              )
            },
            {
              key: 'email',
              label: t('邮件设置'),
              children: (
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  {PREFS.map(([k, title, d], i) => (
                    <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '16px 0', borderTop: i ? '1px solid #EEF0F4' : 0 }}>
                      <div style={{ flex: 1 }}>
                        <b>{t(title)}</b>
                        <div className="mute" style={{ fontSize: 13 }}>{t(d)}</div>
                      </div>
                      <Switch checked={(prefs as any)[k]} onChange={(v) => savePref(k, v)} />
                    </div>
                  ))}
                </div>
              )
            }
          ]}
        />
      </Card>
    </div>
  );
}
