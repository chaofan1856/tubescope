'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { App, Button, Card, Descriptions, Input, Modal, Segmented, Space, Table, Tag } from 'antd';
import { fmtDate } from '@/lib/format';

const TYPE: Record<string, [string, string]> = { ADD: ['收录', 'blue'], CLAIM: ['认领', 'purple'], CORRECTION: ['纠错', 'orange'] };

export default function SubmissionsAdmin({ status, counts, rows }: { status: string; counts: Record<string, number>; rows: any[] }) {
  const router = useRouter();
  const { message } = App.useApp();
  const [current, setCurrent] = useState<any>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  async function act(action: 'approve' | 'reject', force = false) {
    setBusy(true);
    try {
      const r = await fetch(`/api/admin/submissions/${current.id}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action, reviewNote: note, force }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      message.success(action === 'approve' ? '已通过，并已邮件通知提交人' : '已驳回，并已邮件通知提交人');
      setCurrent(null);
      router.refresh();
    } catch (e: any) {
      message.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  const p = current?.payload || {};
  const ytLink = (u: string) => (/^https?:\/\//.test(u) ? u : u.startsWith('@') ? `https://www.youtube.com/${u}` : null);

  return (
    <Card title="收录审核">
      <Segmented
        style={{ marginBottom: 16 }}
        value={status}
        onChange={(v) => router.push(`/admin/submissions?status=${v}`)}
        options={[
          { value: 'PENDING', label: `待审核 ${counts.PENDING || 0}` },
          { value: 'APPROVED', label: `已通过 ${counts.APPROVED || 0}` },
          { value: 'REJECTED', label: `已驳回 ${counts.REJECTED || 0}` }
        ]}
      />
      <Table
        rowKey="id"
        dataSource={rows}
        scroll={{ x: 900 }}
        columns={[
          { title: '类型', dataIndex: 'type', width: 80, render: (t) => <Tag color={TYPE[t][1]}>{TYPE[t][0]}</Tag> },
          { title: '频道', dataIndex: 'channelUrl', ellipsis: true, render: (u, r) => (r.channel ? <Link href={`/channel/${r.channel.id}`} target="_blank">{r.channel.title}</Link> : ytLink(u) ? <a href={ytLink(u)!} target="_blank" rel="noreferrer">{u}</a> : u) },
          { title: '提交人', key: 'user', width: 200, ellipsis: true, render: (_, r) => r.user.email },
          { title: '说明', dataIndex: 'note', ellipsis: true },
          { title: '时间', dataIndex: 'createdAt', width: 110, render: (d) => fmtDate(d) },
          { title: '', key: 'op', width: 80, render: (_, r) => <a onClick={() => { setCurrent(r); setNote(r.reviewNote || ''); }}>{r.status === 'PENDING' ? '审核' : '查看'}</a> }
        ]}
      />
      <Modal
        open={!!current}
        onCancel={() => setCurrent(null)}
        title={current ? `${TYPE[current.type][0]}申请` : ''}
        footer={
          current?.status === 'PENDING' ? (
            <Space>
              <Button danger loading={busy} onClick={() => act('reject')}>驳回</Button>
              {current.type === 'CLAIM' && <Button loading={busy} onClick={() => act('approve', true)}>人工确认通过</Button>}
              <Button type="primary" loading={busy} onClick={() => act('approve')}>{current.type === 'CLAIM' ? '自动核对并通过' : '通过'}</Button>
            </Space>
          ) : null
        }
      >
        {current && (
          <>
            <Descriptions column={1} size="small" bordered>
              <Descriptions.Item label="频道">{ytLink(current.channelUrl) ? <a href={ytLink(current.channelUrl)!} target="_blank" rel="noreferrer">{current.channelUrl}</a> : current.channelUrl}</Descriptions.Item>
              {current.channel && <Descriptions.Item label="已收录频道">{current.channel.title}（当前分类：{current.channel.category?.name || '—'}，国家：{current.channel.countryCode || '未知'}）</Descriptions.Item>}
              <Descriptions.Item label="提交人">{current.user.email}</Descriptions.Item>
              {current.type === 'CLAIM' && <Descriptions.Item label="认领验证码">{p.claimCode}（配置了 YouTube API 时会自动核对频道简介；否则请人工打开频道简介确认后点「人工确认通过」）</Descriptions.Item>}
              {current.type === 'CORRECTION' && (
                <Descriptions.Item label="建议修改">
                  {[p.countryCode && `国家 → ${p.countryCode}`, p.categorySlug && `分类 → ${p.categorySlug}`, typeof p.isAi === 'boolean' && `AI 博主 → ${p.isAi ? '是' : '否'}`, p.aiSubcategory && `AI 子类 → ${p.aiSubcategory}`, typeof p.isChinese === 'boolean' && `中文博主 → ${p.isChinese ? '是' : '否'}`].filter(Boolean).join('；') || '（无具体字段，见说明）'}
                </Descriptions.Item>
              )}
              <Descriptions.Item label="说明">{current.note || '—'}</Descriptions.Item>
            </Descriptions>
            <p style={{ color: '#8c8c8c', fontSize: 12, margin: '12px 0 6px' }}>
              {current.type === 'ADD' && '通过后会新建频道并放入观察池，下次采集补齐统计；订阅达 5 万自动上榜。'}
              {current.type === 'CORRECTION' && '通过后会修改对应字段并锁定，采集不再覆盖。'}
              {current.type === 'CLAIM' && '通过后频道标记为已认领，认领人提交的国家、分类等纠错会直接生效，无需审核。'}
            </p>
            <Input.TextArea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="审核说明（会通过邮件发给提交人）" disabled={current.status !== 'PENDING'} />
          </>
        )}
      </Modal>
    </Card>
  );
}
