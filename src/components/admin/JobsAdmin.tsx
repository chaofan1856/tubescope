'use client';
import { useEffect, useState } from 'react';
import { Alert, App, Button, Card, Popconfirm, Space, Table, Tag } from 'antd';
import dayjs from 'dayjs';

export default function JobsAdmin() {
  const { message } = App.useApp();
  const [data, setData] = useState<{ jobs: any[]; hasKey: boolean; quota?: { used: number; limit: number; search: number } }>({ jobs: [], hasKey: true });
  const load = () => fetch('/api/admin/jobs').then((r) => r.json()).then(setData);

  useEffect(() => {
    load();
    const t = setInterval(load, 5000); // 运行中时自动刷新进度
    return () => clearInterval(t);
  }, []);

  async function run(action: 'collect' | 'digest') {
    const r = await fetch('/api/admin/jobs', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action }) });
    const j = await r.json();
    if (!r.ok) return message.error(j.error);
    message.success(action === 'collect' ? '采集已开始，列表会自动刷新' : '周报已开始在后台发送，结果见邮件发送记录');
    load();
  }

  return (
    <Card
      title="采集任务"
      extra={
        <Space>
          <Popconfirm title="给所有开启周报的用户发送本周周报？" onConfirm={() => run('digest')}>
            <Button>发送周报</Button>
          </Popconfirm>
          <Popconfirm title="立即采集？只处理今天还没更新的频道，每 50 个消耗 1 单位配额" onConfirm={() => run('collect')}>
            <Button type="primary" disabled={!data.hasKey}>立即采集</Button>
          </Popconfirm>
        </Space>
      }
    >
      {!data.hasKey && <Alert style={{ marginBottom: 16 }} type="warning" showIcon message="服务器未配置 YOUTUBE_API_KEY，无法采集。可以先在「频道管理」手工维护数据。" />}
      <Alert
        style={{ marginBottom: 16 }}
        type="info"
        showIcon
        message={`采集容器（worker）每天北京时间 16～17 点自动运行（YouTube 配额重置之后），失败会自动重试并邮件通知管理员；也可以在这里手动触发。中断或配额不够时，下次会接着未完成的部分继续。${data.quota ? `今日配额已用 ${data.quota.used.toLocaleString()} / ${data.quota.limit.toLocaleString()}，搜索 ${data.quota.search} / 100 次。` : ''}`}
      />
      <Table scroll={{ x: 'max-content' }}
        rowKey="id"
        dataSource={data.jobs}
        columns={[
          { title: '采集日', dataIndex: 'day', width: 110, render: (d, r) => (d ? String(d).slice(0, 10) : r.week) },
          { title: '状态', dataIndex: 'status', width: 90, render: (s) => <Tag color={s === 'success' ? 'green' : s === 'failed' ? 'red' : s === 'partial' ? 'orange' : 'processing'}>{s === 'success' ? '成功' : s === 'failed' ? '失败' : s === 'partial' ? '部分完成' : '运行中'}</Tag> },
          { title: '触发', dataIndex: 'trigger', width: 80, render: (t) => (t === 'manual' ? '手动' : '定时') },
          { title: '进度', key: 'p', width: 140, render: (_, r) => `${r.channelsUpdated.toLocaleString()} / ${r.channelsTotal.toLocaleString()}` },
          { title: '新增频道', dataIndex: 'channelsAdded', width: 90, render: (n) => (n || 0).toLocaleString() },
          { title: '配额', dataIndex: 'quotaUsed', width: 80 },
          { title: '开始', dataIndex: 'startedAt', width: 160, render: (d) => dayjs(d).format('YYYY-MM-DD HH:mm') },
          { title: '耗时', key: 'd', width: 90, render: (_, r) => (r.finishedAt ? `${Math.round((+new Date(r.finishedAt) - +new Date(r.startedAt)) / 1000)} 秒` : '—') },
          { title: '错误 / 说明', dataIndex: 'error', ellipsis: true }
        ]}
      />
    </Card>
  );
}
