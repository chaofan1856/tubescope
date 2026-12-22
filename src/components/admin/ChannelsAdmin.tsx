'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { App, Alert, Button, Card, Checkbox, Descriptions, Drawer, Form, Input, InputNumber, Modal, Popconfirm, Select, Space, Switch, Table, Tag, Timeline, Tooltip, Upload } from 'antd';
import { LockOutlined, PlusOutlined, UploadOutlined } from '@ant-design/icons';
import { AI_SUBCATEGORIES, LANGUAGES } from '@/lib/constants';
import { fmtCount, fmtDate, fmtGrowth } from '@/lib/format';
import { ChannelAvatar } from '../Bits';

type Opt = { value: any; label: string };

const STATUS: Record<string, [string, string]> = { ACTIVE: ['上榜', 'green'], HIDDEN: ['隐藏', 'default'], WATCH: ['观察池', 'blue'], REMOVED: ['已下榜', 'red'] };
const LOCKABLE = [
  ['title', '频道名'],
  ['handle', 'handle'],
  ['description', '简介'],
  ['thumbnailUrl', '头像'],
  ['countryCode', '国家'],
  ['subscriberCount', '订阅数'],
  ['viewCount', '总播放'],
  ['isChinese', '中文标注']
];
const SAMPLE_CSV = 'youtubeId,handle,title,countryCode,categorySlug,subscriberCount,viewCount,isAi,aiSubcategory,isChinese,language,note\n,@example,Example Channel,US,science-tech,120000,,1,工具测评,0,en,手工录入示例\n';

async function req(url: string, method: string, body?: unknown) {
  const r = await fetch(url, { method, headers: body ? { 'content-type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || '操作失败');
  return j;
}

export default function ChannelsAdmin({ countries, categories }: { countries: Opt[]; categories: Opt[] }) {
  const { message } = App.useApp();
  const [filters, setFilters] = useState<Record<string, any>>({ page: 1, size: 20, sort: 'subscriberCount' });
  const [data, setData] = useState<{ rows: any[]; total: number }>({ rows: [], total: 0 });
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState<any | null>(null); // null 关闭，{} 新建
  const [detail, setDetail] = useState<{ logs: any[]; snapshots: any[] } | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const openId = useRef<string | null>(null);
  const [csv, setCsv] = useState('');
  const [importResult, setImportResult] = useState<any>(null);
  const [form] = Form.useForm();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const q = new URLSearchParams(Object.entries(filters).filter(([, v]) => v !== undefined && v !== '' && v !== null && v !== false).map(([k, v]) => [k, v === true ? '1' : String(v)]));
      setData(await req(`/api/admin/channels?${q}`, 'GET'));
    } catch (e: any) {
      message.error(e.message);
    } finally {
      setLoading(false);
    }
  }, [filters, message]);

  useEffect(() => {
    load();
  }, [load]);

  async function open(row: any | null) {
    setDetail(null);
    form.resetFields();
    openId.current = null;
    if (!row) {
      setEditing({});
      form.setFieldsValue({ status: 'ACTIVE', isAi: false, isChinese: false, isAiGenerated: false, hiddenSubscriberCount: false, lockedFields: [] });
      return;
    }
    setEditing(row);
    form.setFieldsValue({ ...row, aiShare: row.aiShare === null ? null : Math.round(row.aiShare * 100) });
    openId.current = row.id;
    try {
      const j = await req(`/api/admin/channels/${row.id}`, 'GET');
      // 快速切换频道时，只采用当前打开的频道的结果
      if (openId.current === row.id) setDetail({ logs: j.logs, snapshots: j.channel.snapshots });
    } catch (e: any) {
      if (openId.current === row.id) message.error(e.message || '加载频道详情失败');
    }
  }

  async function save() {
    if (saving) return;
    const v = await form.validateFields();
    // antd 清空下拉框得到 undefined，JSON 会丢掉它，导致「清空」不生效；统一转成 null
    const NULLABLE = ['youtubeId', 'handle', 'description', 'thumbnailUrl', 'countryCode', 'categoryId', 'language', 'aiSubcategory', 'subscriberCount', 'viewCount', 'videoCount', 'note'];
    const cleared = { ...v };
    for (const k of NULLABLE) if (k in cleared && cleared[k] === undefined) cleared[k] = null;
    const body = { ...cleared, aiShare: v.aiShare === null || v.aiShare === undefined ? null : v.aiShare / 100 };
    setSaving(true);
    try {
      if (editing?.id) await req(`/api/admin/channels/${editing.id}`, 'PATCH', body);
      else await req('/api/admin/channels', 'POST', body);
      message.success('已保存');
      setEditing(null);
      load();
    } catch (e: any) {
      message.error(e.message);
    } finally {
      setSaving(false);
    }
  }

  async function remove(id: string, hard = false) {
    try {
      await req(`/api/admin/channels/${id}${hard ? '?hard=1' : ''}`, 'DELETE');
      message.success(hard ? '已彻底删除' : '已下榜');
      setEditing(null);
      load();
    } catch (e: any) {
      message.error(e.message);
    }
  }

  async function quick(id: string, patch: object) {
    try {
      await req(`/api/admin/channels/${id}`, 'PATCH', patch);
      load();
    } catch (e: any) {
      message.error(e.message);
    }
  }

  async function runImport(dry: boolean) {
    const r = await fetch(`/api/admin/channels/import${dry ? '?dryRun=1' : ''}`, { method: 'POST', body: csv });
    const j = await r.json();
    if (!r.ok) return message.error(j.error);
    setImportResult(j);
    if (!dry) {
      message.success(`导入完成：新建 ${j.created}，更新 ${j.updated}`);
      load();
    }
  }

  const set = (patch: Record<string, any>) => setFilters((f) => ({ ...f, page: 1, ...patch }));

  return (
    <Card
      title="频道管理"
      extra={
        <Space>
          <Button icon={<UploadOutlined />} onClick={() => { setImportOpen(true); setImportResult(null); }}>批量导入 CSV</Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => open(null)}>新建频道</Button>
        </Space>
      }
    >
      <Space wrap style={{ marginBottom: 16 }}>
        <Input.Search allowClear placeholder="名称 / handle / 频道 ID" style={{ width: 240 }} onSearch={(q) => set({ q })} />
        <Select allowClear placeholder="状态" style={{ width: 110 }} onChange={(status) => set({ status })} options={Object.entries(STATUS).map(([k, [l]]) => ({ value: k, label: l }))} />
        <Select allowClear placeholder="来源" style={{ width: 110 }} onChange={(source) => set({ source })} options={[{ value: 'discover', label: '自动发现' }, { value: 'api', label: '采集' }, { value: 'manual', label: '手工' }, { value: 'seed', label: '样例' }]} />
        <Select allowClear showSearch optionFilterProp="label" placeholder="国家" style={{ width: 130 }} onChange={(country) => set({ country })} options={[{ value: 'unknown', label: '未知国家' }, ...countries]} />
        <Select allowClear showSearch optionFilterProp="label" placeholder="分类" style={{ width: 170 }} onChange={(categoryId) => set({ categoryId })} options={categories} />
        <Checkbox onChange={(e) => set({ ai: e.target.checked })}>AI 博主</Checkbox>
        <Checkbox onChange={(e) => set({ chinese: e.target.checked })}>中文博主</Checkbox>
        <Checkbox onChange={(e) => set({ locked: e.target.checked })}>有锁定字段</Checkbox>
        <Checkbox onChange={(e) => set({ noId: e.target.checked })}>缺少频道 ID</Checkbox>
        <Select value={filters.sort} style={{ width: 140 }} onChange={(sort) => set({ sort })} options={[{ value: 'subscriberCount', label: '按订阅数' }, { value: 'weeklySubGrowth', label: '按周增长' }, { value: 'updatedAt', label: '按最近修改' }, { value: 'firstIndexedAt', label: '按收录时间' }]} />
      </Space>
      <Table
        rowKey="id"
        size="middle"
        loading={loading}
        dataSource={data.rows}
        scroll={{ x: 1100 }}
        pagination={{ current: filters.page, pageSize: filters.size, total: data.total, showSizeChanger: true, showTotal: (t) => `共 ${t.toLocaleString()} 个`, onChange: (page, size) => setFilters((f) => ({ ...f, page, size })) }}
        columns={[
          {
            title: '频道',
            key: 'title',
            render: (_, r) => (
              <Space>
                <ChannelAvatar title={r.title} src={r.thumbnailUrl} size={32} />
                <span>
                  <a onClick={() => open(r)}>{r.title}</a>
                  <div style={{ fontSize: 12, color: '#8c8c8c' }}>{r.handle || '—'} · {r.youtubeId || <Tag color="orange">无频道 ID</Tag>}</div>
                </span>
              </Space>
            )
          },
          { title: '国家', key: 'country', width: 90, render: (_, r) => r.country?.name || '未知' },
          { title: '分类', key: 'cat', width: 110, render: (_, r) => r.category?.name || '—' },
          { title: '订阅', dataIndex: 'subscriberCount', width: 100, align: 'right', render: (v) => fmtCount(v) },
          { title: '周增长', dataIndex: 'weeklySubGrowth', width: 100, align: 'right', render: (v) => fmtGrowth(v) },
          { title: 'AI', dataIndex: 'isAi', width: 70, render: (v, r) => (v ? <Tag color="purple">{r.aiSubcategory || 'AI'}</Tag> : '') },
          { title: '中文', dataIndex: 'isChinese', width: 60, render: (v) => (v ? <Tag color="red">中文</Tag> : '') },
          { title: '状态', dataIndex: 'status', width: 90, render: (s) => <Tag color={STATUS[s][1]}>{STATUS[s][0]}</Tag> },
          { title: '锁定', dataIndex: 'lockedFields', width: 60, render: (l: string[]) => (l?.length ? <Tooltip title={l.join(', ')}><LockOutlined /></Tooltip> : '') },
          { title: '来源', dataIndex: 'source', width: 70 },
          {
            title: '操作',
            key: 'op',
            width: 150,
            fixed: 'right',
            render: (_, r) => (
              <Space size="small">
                <a onClick={() => open(r)}>编辑</a>
                {r.status === 'HIDDEN' ? <a onClick={() => quick(r.id, { status: 'ACTIVE' })}>恢复</a> : <a onClick={() => quick(r.id, { status: 'HIDDEN' })}>隐藏</a>}
                <a href={`/channel/${r.id}`} target="_blank" rel="noreferrer">前台</a>
              </Space>
            )
          }
        ]}
      />

      <Drawer
        width="min(720px, 100vw)"
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing?.id ? `编辑：${editing.title}` : '新建频道'}
        extra={
          <Space>
            {editing?.id && (
              <>
                <Popconfirm title="下榜后前台不再展示，可随时恢复" onConfirm={() => remove(editing.id)}>
                  <Button danger>下榜</Button>
                </Popconfirm>
                <Popconfirm title="彻底删除频道及全部历史快照，无法恢复。确定？" okButtonProps={{ danger: true }} onConfirm={() => remove(editing.id, true)}>
                  <Button danger type="text">彻底删除</Button>
                </Popconfirm>
              </>
            )}
            <Button type="primary" loading={saving} onClick={save}>保存</Button>
          </Space>
        }
      >
        <Alert style={{ marginBottom: 16 }} type="info" showIcon message="手工修改的字段建议在下方「锁定字段」中勾选，否则每周采集会用 YouTube 数据覆盖。国家、分类、AI 与中文标注不会被采集覆盖。" />
        <Form form={form} layout="vertical">
          <Space.Compact block>
            <Form.Item name="title" label="频道名" rules={[{ required: true }]} style={{ flex: 2 }}>
              <Input />
            </Form.Item>
          </Space.Compact>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 16px' }}>
            <Form.Item name="youtubeId" label="YouTube 频道 ID" tooltip="UC 开头的 24 位 ID；不知道可以只填 handle，采集时自动补齐">
              <Input placeholder="UCxxxxxxxxxxxxxxxxxxxxxx" />
            </Form.Item>
            <Form.Item name="handle" label="handle">
              <Input placeholder="@handle" />
            </Form.Item>
            <Form.Item name="countryCode" label="国家/地区">
              <Select allowClear showSearch optionFilterProp="label" options={countries} />
            </Form.Item>
            <Form.Item name="categoryId" label="分类">
              <Select allowClear showSearch optionFilterProp="label" options={categories} />
            </Form.Item>
            <Form.Item name="language" label="语言">
              <Select allowClear options={LANGUAGES.map((l) => ({ value: l.key, label: l.label }))} />
            </Form.Item>
            <Form.Item name="status" label="状态">
              <Select options={Object.entries(STATUS).map(([k, [l]]) => ({ value: k, label: l }))} />
            </Form.Item>
            <Form.Item name="subscriberCount" label="订阅数">
              <InputNumber style={{ width: '100%' }} min={0} formatter={(v) => (v === undefined || v === null || String(v) === '' ? '' : Number(v).toLocaleString())} parser={(v) => (v && v.replace(/,/g, '').trim() ? Number(v.replace(/,/g, '')) : null) as any} />
            </Form.Item>
            <Form.Item name="viewCount" label="总播放">
              <InputNumber style={{ width: '100%' }} min={0} formatter={(v) => (v === undefined || v === null || String(v) === '' ? '' : Number(v).toLocaleString())} parser={(v) => (v && v.replace(/,/g, '').trim() ? Number(v.replace(/,/g, '')) : null) as any} />
            </Form.Item>
            <Form.Item name="videoCount" label="视频数">
              <InputNumber style={{ width: '100%' }} min={0} />
            </Form.Item>
            <Form.Item name="thumbnailUrl" label="头像地址">
              <Input />
            </Form.Item>
            <Form.Item name="isAi" label="AI 博主" valuePropName="checked">
              <Switch />
            </Form.Item>
            <Form.Item name="aiSubcategory" label="AI 子类">
              <Select allowClear options={AI_SUBCATEGORIES.map((s) => ({ value: s, label: s }))} />
            </Form.Item>
            <Form.Item name="aiShare" label="AI 内容占比 %">
              <InputNumber style={{ width: '100%' }} min={0} max={100} />
            </Form.Item>
            <Form.Item name="isChinese" label="中文博主" valuePropName="checked" tooltip="进入中文博主专题；采集时国家为中国大陆/港澳台会自动标注">
              <Switch />
            </Form.Item>
            <Form.Item name="isAiGenerated" label="AI 自动生成内容频道" valuePropName="checked" tooltip="单独标注，不计入 AI 博主榜">
              <Switch />
            </Form.Item>
            <Form.Item name="hiddenSubscriberCount" label="隐藏订阅数" valuePropName="checked">
              <Switch />
            </Form.Item>
          </div>
          <Form.Item name="description" label="简介">
            <Input.TextArea rows={3} />
          </Form.Item>
          <Form.Item name="lockedFields" label="锁定字段（采集时不覆盖）">
            <Checkbox.Group options={LOCKABLE.map(([v, l]) => ({ value: v, label: l }))} />
          </Form.Item>
          <Form.Item name="note" label="内部备注">
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
        {editing?.id && (
          <>
            <Descriptions size="small" column={2} title="统计" style={{ marginTop: 8 }}>
              <Descriptions.Item label="收录时间">{fmtDate(editing.firstIndexedAt)}</Descriptions.Item>
              <Descriptions.Item label="最近同步">{fmtDate(editing.lastSyncedAt)}</Descriptions.Item>
              <Descriptions.Item label="全球排名">{editing.rankGlobal ?? '—'}</Descriptions.Item>
              <Descriptions.Item label="4 周增长">{fmtGrowth(editing.fourWeekSubGrowth)}</Descriptions.Item>
            </Descriptions>
            {detail && (
              <>
                <h4>最近快照</h4>
                <Table scroll={{ x: 'max-content' }} size="small" rowKey="id" pagination={false} dataSource={detail.snapshots} columns={[{ title: '周', dataIndex: 'week' }, { title: '订阅', dataIndex: 'subscriberCount', render: (v) => fmtCount(v) }, { title: '播放', dataIndex: 'viewCount', render: (v) => fmtCount(v) }, { title: '视频', dataIndex: 'videoCount' }]} />
                <h4 style={{ marginTop: 16 }}>修改记录</h4>
                <Timeline items={detail.logs.map((l) => ({ children: `${fmtDate(l.createdAt)} · ${l.action}` }))} />
              </>
            )}
          </>
        )}
      </Drawer>

      <Modal open={importOpen} onCancel={() => setImportOpen(false)} width={760} title="批量导入频道（CSV）" footer={[<Button key="c" onClick={() => setImportOpen(false)}>关闭</Button>, <Button key="d" onClick={() => runImport(true)} disabled={!csv}>先校验</Button>, <Button key="i" type="primary" onClick={() => runImport(false)} disabled={!csv}>导入</Button>]}>
        <p style={{ color: '#595959' }}>
          按 youtubeId 或 handle 匹配：已存在则更新，否则新建。必填列 <code>title</code>，以及 <code>youtubeId</code> 或 <code>handle</code> 之一。分类填 slug（见「分类与国家」）。
          <a style={{ marginLeft: 8 }} href={`data:text/csv;charset=utf-8,${encodeURIComponent('﻿' + SAMPLE_CSV)}`} download="tubescope-import-sample.csv">下载模板</a>
        </p>
        <Upload accept=".csv,text/csv" maxCount={1} beforeUpload={(f) => { f.text().then(setCsv); return false; }}>
          <Button icon={<UploadOutlined />}>选择 CSV 文件</Button>
        </Upload>
        <Input.TextArea style={{ marginTop: 12, fontFamily: 'monospace' }} rows={8} value={csv} onChange={(e) => setCsv(e.target.value)} placeholder={SAMPLE_CSV} />
        {importResult && (
          <Alert
            style={{ marginTop: 12 }}
            type={importResult.errors.length ? 'warning' : 'success'}
            message={importResult.dryRun ? `校验完成：共 ${importResult.total} 行，${importResult.errors.length} 行有问题` : `已导入：新建 ${importResult.created}，更新 ${importResult.updated}，失败 ${importResult.errors.length}`}
            description={importResult.errors.length ? <div style={{ maxHeight: 160, overflow: 'auto' }}>{importResult.errors.map((e: string) => <div key={e}>{e}</div>)}</div> : undefined}
          />
        )}
      </Modal>
    </Card>
  );
}
