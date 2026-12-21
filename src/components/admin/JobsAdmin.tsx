'use client';
import { useEffect, useState } from 'react';
import { Alert, App, Button, Card, Popconfirm, Space, Table, Tag } from 'antd';
import dayjs from 'dayjs';

export default function JobsAdmin() {
  const { message } = App.useApp();
  const [data, setData] = useState<{ jobs: any[]; hasKey: boolean }>({ jobs: [], hasKey: true });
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
          <Popconfirm title="立即采集全部频道？会消耗 YouTube API 配额（约每 50 个频道 1 单位）" onConfirm={() => run('collect')}>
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
        message="定时采集由 GitHub Actions 每周一 UTC 02:00 运行（.github/workflows/weekly-collect.yml），也可以在这里手动触发。YouTube API 默认每天 10,000 单位配额，每 50 个频道消耗 1 单位。"
      />
      <Table scroll={{ x: 'max-content' }}
        rowKey="id"
        dataSource={data.jobs}
        columns={[
          { title: '周', dataIndex: 'week', width: 100 },
          { title: '状态', dataIndex: 'status', width: 90, render: (s) => <Tag color={s === 'success' ? 'green' : s === 'failed' ? 'red' : s === 'partial' ? 'orange' : 'processing'}>{s === 'success' ? '成功' : s === 'failed' ? '失败' : s === 'partial' ? '部分失败' : '运行中'}</Tag> },
          { title: '触发', dataIndex: 'trigger', width: 80, render: (t) => (t === 'manual' ? '手动' : '定时') },
          { title: '进度', key: 'p', width: 140, render: (_, r) => `${r.channelsUpdated.toLocaleString()} / ${r.channelsTotal.toLocaleString()}` },
          { title: '配额', dataIndex: 'quotaUsed', width: 80 },
          { title: '开始', dataIndex: 'startedAt', width: 160, render: (d) => dayjs(d).format('YYYY-MM-DD HH:mm') },
          { title: '耗时', key: 'd', width: 90, render: (_, r) => (r.finishedAt ? `${Math.round((+new Date(r.finishedAt) - +new Date(r.startedAt)) / 1000)} 秒` : '—') },
          { title: '错误 / 说明', dataIndex: 'error', ellipsis: true }
        ]}
      />
    </Card>
  );
}
