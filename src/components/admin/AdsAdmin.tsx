'use client';
import { useEffect, useMemo, useState } from 'react';
import dayjs, { Dayjs } from 'dayjs';
import {
  App,
  Button,
  Card,
  Col,
  DatePicker,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Radio,
  Row,
  Segmented,
  Select,
  Space,
  Statistic,
  Switch,
  Table,
  Tag,
  Tooltip,
  Upload
} from 'antd';
import { DeleteOutlined, EditOutlined, LinkOutlined, PlusOutlined, UploadOutlined } from '@ant-design/icons';
import { AD_IMAGE_MAX, adState, AdState } from '@/lib/adSlots';

type Slot = { key: string; name: string; where: string; variant: string; size: string; mobile: string };
type Ad = {
  id: string;
  slot: string;
  advertiser: string | null;
  title: string;
  subtitle: string | null;
  cta: string | null;
  linkUrl: string;
  imageId: string | null;
  mobileImageId: string | null;
  lang: string;
  weight: number;
  enabled: boolean;
  startAt: string;
  endAt: string | null;
  impressions: number;
  clicks: number;
  note: string | null;
};

const STATE: Record<AdState, { label: string; color: string }> = {
  live: { label: '投放中', color: 'green' },
  scheduled: { label: '未开始', color: 'blue' },
  ended: { label: '已结束', color: 'default' },
  off: { label: '已停用', color: 'orange' }
};
const LANG: Record<string, string> = { all: '全部语言', zh: '仅中文', en: '仅英文' };
const img = (id: string) => `/api/ad/img/${id}`;
const ratio = (s: string) => s.replace('×', ' / ');
const ctr = (a: { impressions: number; clicks: number }) => (a.impressions ? ((a.clicks / a.impressions) * 100).toFixed(2) + '%' : '—');
const fmt = (d: string | null) => (d ? dayjs(d).format('YYYY-MM-DD HH:mm') : '长期');

async function send(url: string, method: string, body?: object) {
  const r = await fetch(url, { method, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || '操作失败');
  return j;
}

/** 图片上传：传到 /api/admin/ads/upload，表单里只存图片 id */
function ImageField({ value, onChange, hint }: { value?: string | null; onChange?: (v: string | null) => void; hint: string }) {
  const { message } = App.useApp();
  const [busy, setBusy] = useState(false);
  return (
    <div className="ad-up">
      {value ? (
        <div className="ad-up-pic">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={img(value)} alt="" />
          <Button size="small" danger icon={<DeleteOutlined />} onClick={() => onChange?.(null)}>
            移除
          </Button>
        </div>
      ) : null}
      <Upload
        accept="image/png,image/jpeg,image/webp,image/gif"
        showUploadList={false}
        beforeUpload={(f) => {
          if (f.size > AD_IMAGE_MAX) {
            message.error('图片不能超过 1.5MB');
            return Upload.LIST_IGNORE;
          }
          return true;
        }}
        customRequest={async ({ file }) => {
          setBusy(true);
          try {
            const fd = new FormData();
            fd.append('file', file as Blob);
            const r = await fetch('/api/admin/ads/upload', { method: 'POST', body: fd });
            const j = await r.json();
            if (!r.ok) throw new Error(j.error);
            onChange?.(j.id);
          } catch (e: any) {
            message.error(e.message || '上传失败');
          } finally {
            setBusy(false);
          }
        }}
      >
        <Button icon={<UploadOutlined />} loading={busy}>
          {value ? '更换图片' : '上传图片'}
        </Button>
      </Upload>
      <div className="ad-up-hint">{hint}</div>
    </div>
  );
}

/** 表单右侧的实时预览：和前台用同一套样式 */
function Preview({ slot, v }: { slot?: Slot; v: Partial<Ad> }) {
  if (!slot) return <Empty description="先选择广告位" image={Empty.PRESENTED_IMAGE_SIMPLE} />;
  const title = v.title || '广告标题';
  const cta = v.cta || '了解更多';
  const desk = v.imageId ? (
    <div className={`ad-live ad-live-${slot.variant}`} style={{ '--ar': ratio(slot.size), maxWidth: '100%' } as React.CSSProperties}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={img(v.imageId)} alt="" />
      <span className="ad-label">广告</span>
    </div>
  ) : slot.variant === 'bar' ? (
    <div className="ad-bar" style={{ borderRadius: 10 }}>
      <div className="ad-bar-in" style={{ padding: '0 12px' }}>
        <span className="ad-bar-tag">AD</span>
        <span className="ad-bar-txt">
          <b>{title}</b>
          {v.subtitle && <span> · {v.subtitle}</span>}
        </span>
        <span className="ad-bar-cta">{cta} →</span>
      </div>
    </div>
  ) : (
    <div className={`ad-slot ad-${slot.variant} ad-sponsored`}>
      <span className="ad-label">广告</span>
      <span className="ad-ic">
        <b className="ad-ini">{v.advertiser ? Array.from(v.advertiser)[0].toUpperCase() : 'AD'}</b>
      </span>
      <span className="ad-body">
        <span className="ad-eyebrow">{v.advertiser || '赞助'}</span>
        <b>{title}</b>
        {v.subtitle && <small>{v.subtitle}</small>}
      </span>
      <span className="ad-cta">{cta} →</span>
    </div>
  );
  return (
    <div className="ad-prev">
      <div className="ad-prev-h">电脑端 · {slot.size}</div>
      <div style={slot.variant === 'rect' ? { maxWidth: 300 } : undefined}>{desk}</div>
      {v.mobileImageId && slot.mobile && (
        <>
          <div className="ad-prev-h">手机端 · {slot.mobile}</div>
          <div className="ad-live" style={{ '--ar': ratio(slot.mobile), maxWidth: 260, margin: 0 } as React.CSSProperties}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={img(v.mobileImageId)} alt="" />
            <span className="ad-label">广告</span>
          </div>
        </>
      )}
      {!v.imageId && <div className="ad-prev-tip">未上传图片时展示文字广告：标题、副标题和按钮文字。</div>}
    </div>
  );
}

export default function AdsAdmin({ slots }: { slots: Slot[] }) {
  const { message } = App.useApp();
  const [ads, setAds] = useState<Ad[] | null>(null);
  const [filter, setFilter] = useState<'all' | AdState>('all');
  const [slotFilter, setSlotFilter] = useState<string | undefined>();
  const [editing, setEditing] = useState<Ad | 'new' | null>(null);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm();
  const watched = Form.useWatch([], form) || {};
  const slotMap = useMemo(() => Object.fromEntries(slots.map((s) => [s.key, s])), [slots]);

  const load = () =>
    fetch('/api/admin/ads')
      .then((r) => r.json())
      .then((j) => setAds(j.ads || []));
  useEffect(() => {
    load();
  }, []);

  const now = Date.now();
  const withState = (ads || []).map((a) => ({ ...a, state: adState(a, now) }));
  const live = withState.filter((a) => a.state === 'live');
  const totals = withState.reduce((s, a) => ({ imp: s.imp + a.impressions, clk: s.clk + a.clicks }), { imp: 0, clk: 0 });
  const rows = withState.filter((a) => (filter === 'all' || a.state === filter) && (!slotFilter || a.slot === slotFilter));

  function open(a: Ad | 'new', slot?: string) {
    setEditing(a);
    form.resetFields();
    if (a === 'new') form.setFieldsValue({ slot, lang: 'all', weight: 1, enabled: true, period: [dayjs().startOf('hour'), null] });
    else form.setFieldsValue({ ...a, period: [dayjs(a.startAt), a.endAt ? dayjs(a.endAt) : null] });
  }

  async function save() {
    const v = await form.validateFields();
    const [start, end] = (v.period || []) as [Dayjs | null, Dayjs | null];
    const body = { ...v, period: undefined, startAt: (start || dayjs()).toISOString(), endAt: end ? end.toISOString() : null, imageId: v.imageId || null, mobileImageId: v.mobileImageId || null };
    setSaving(true);
    try {
      if (editing === 'new') await send('/api/admin/ads', 'POST', body);
      else if (editing) await send(`/api/admin/ads/${editing.id}`, 'PUT', body);
      message.success('已保存，前台 1 分钟内生效');
      setEditing(null);
      load();
    } catch (e: any) {
      message.error(e.message);
    } finally {
      setSaving(false);
    }
  }

  async function toggle(a: Ad, enabled: boolean) {
    try {
      await send(`/api/admin/ads/${a.id}`, 'PUT', { enabled });
      load();
    } catch (e: any) {
      message.error(e.message);
    }
  }
  async function remove(a: Ad) {
    try {
      await send(`/api/admin/ads/${a.id}`, 'DELETE');
      message.success('已删除');
      load();
    } catch (e: any) {
      message.error(e.message);
    }
  }

  const curSlot = slotMap[watched.slot];

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Row gutter={[16, 16]}>
        <Col xs={12} lg={6}><Card><Statistic title="投放中的广告" value={live.length} /></Card></Col>
        <Col xs={12} lg={6}><Card><Statistic title="已售广告位" value={new Set(live.map((a) => a.slot)).size} suffix={`/ ${slots.length}`} /></Card></Col>
        <Col xs={12} lg={6}><Card><Statistic title="累计曝光" value={totals.imp} /></Card></Col>
        <Col xs={12} lg={6}><Card><Statistic title="累计点击 · 点击率" value={totals.clk} suffix={<span style={{ fontSize: 14, color: '#8c8c8c' }}>· {ctr({ impressions: totals.imp, clicks: totals.clk })}</span>} /></Card></Col>
      </Row>

      <Card title="广告位总览" extra={<span style={{ color: '#8c8c8c', fontSize: 12 }}>空闲的广告位在前台显示「招商中」，点击进入广告投放页</span>}>
        <div className="ad-slots-grid">
          {slots.map((s) => {
            const on = live.filter((a) => a.slot === s.key);
            return (
              <div key={s.key} className={`ad-slot-cell${on.length ? ' on' : ''}`}>
                <div className="ad-slot-cell-h">
                  <b>{s.name}</b>
                  {on.length ? <Tag color="green">投放中{on.length > 1 ? ` · ${on.length} 条轮播` : ''}</Tag> : <Tag>空闲</Tag>}
                </div>
                <div className="ad-slot-cell-m">{s.where}</div>
                <div className="ad-slot-cell-m">电脑端 {s.size}{s.mobile ? ` · 手机端 ${s.mobile}` : ''}</div>
                <div className="ad-slot-cell-f">
                  <span className="ad-slot-cell-t">{on.map((a) => a.title).join('、') || '—'}</span>
                  <Space size={4}>
                    <Button size="small" type="link" onClick={() => setSlotFilter(s.key)}>查看</Button>
                    <Button size="small" type="primary" ghost icon={<PlusOutlined />} onClick={() => open('new', s.key)}>投放</Button>
                  </Space>
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      <Card
        title="广告列表"
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => open('new')}>
            新建广告
          </Button>
        }
      >
        <Space wrap style={{ marginBottom: 12 }}>
          <Segmented
            value={filter}
            onChange={(v) => setFilter(v as any)}
            options={[{ label: '全部', value: 'all' }, ...(Object.keys(STATE) as AdState[]).map((k) => ({ label: `${STATE[k].label} ${withState.filter((a) => a.state === k).length}`, value: k }))]}
          />
          <Select allowClear placeholder="全部广告位" style={{ width: 180 }} value={slotFilter} onChange={setSlotFilter} options={slots.map((s) => ({ value: s.key, label: s.name }))} />
        </Space>
        <Table<Ad & { state: AdState }>
          rowKey="id"
          loading={!ads}
          dataSource={rows}
          scroll={{ x: 1080 }}
          pagination={{ pageSize: 20, hideOnSinglePage: true }}
          locale={{ emptyText: <Empty description="还没有广告，点击右上角「新建广告」开始投放" /> }}
          columns={[
            {
              title: '素材',
              key: 'pic',
              width: 140,
              render: (_, a) =>
                a.imageId ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={img(a.imageId)} alt="" className="ad-thumb" />
                ) : (
                  <span className="ad-thumb ad-thumb-txt">文字广告</span>
                )
            },
            {
              title: '广告',
              key: 'title',
              render: (_, a) => (
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600 }}>{a.title}</div>
                  <div style={{ fontSize: 12, color: '#8c8c8c' }}>
                    {a.advertiser || '未填写广告主'} ·{' '}
                    <a href={a.linkUrl} target="_blank" rel="noopener noreferrer">
                      <LinkOutlined /> {a.linkUrl.replace(/^https?:\/\//, '').slice(0, 32)}
                    </a>
                  </div>
                </div>
              )
            },
            { title: '广告位', dataIndex: 'slot', width: 140, render: (s) => slotMap[s]?.name || s },
            {
              title: '投放时间',
              key: 'period',
              width: 170,
              render: (_, a) => (
                <div style={{ fontSize: 12 }}>
                  <div>{fmt(a.startAt)}</div>
                  <div style={{ color: '#8c8c8c' }}>至 {fmt(a.endAt)}</div>
                </div>
              )
            },
            {
              title: '状态',
              key: 'state',
              width: 110,
              render: (_, a) => (
                <Space direction="vertical" size={2}>
                  <Tag color={STATE[a.state].color}>{STATE[a.state].label}</Tag>
                  <span style={{ fontSize: 12, color: '#8c8c8c' }}>
                    {LANG[a.lang]}
                    {a.weight > 1 ? ` · 权重 ${a.weight}` : ''}
                  </span>
                </Space>
              )
            },
            { title: '曝光', dataIndex: 'impressions', width: 90, align: 'right', render: (n) => n.toLocaleString() },
            { title: '点击', dataIndex: 'clicks', width: 80, align: 'right', render: (n) => n.toLocaleString() },
            { title: '点击率', key: 'ctr', width: 80, align: 'right', render: (_, a) => ctr(a) },
            {
              title: '操作',
              key: 'op',
              width: 150,
              fixed: 'right',
              render: (_, a) => (
                <Space size={4}>
                  <Tooltip title={a.enabled ? '停用' : '启用'}>
                    <Switch size="small" checked={a.enabled} onChange={(v) => toggle(a, v)} />
                  </Tooltip>
                  <Button size="small" type="link" icon={<EditOutlined />} onClick={() => open(a)}>
                    编辑
                  </Button>
                  <Popconfirm title="删除这条广告？" description="统计数据会一起删除，无法恢复" okText="删除" okButtonProps={{ danger: true }} onConfirm={() => remove(a)}>
                    <Button size="small" type="link" danger icon={<DeleteOutlined />} />
                  </Popconfirm>
                </Space>
              )
            }
          ]}
        />
      </Card>

      <Modal
        open={!!editing}
        title={editing === 'new' ? '新建广告' : '编辑广告'}
        width={980}
        okText="保存"
        confirmLoading={saving}
        onOk={save}
        onCancel={() => setEditing(null)}
        destroyOnClose
      >
        <Row gutter={24}>
          <Col xs={24} md={13}>
            <Form form={form} layout="vertical" requiredMark="optional">
              <Form.Item name="slot" label="广告位" rules={[{ required: true, message: '请选择广告位' }]}>
                <Select options={slots.map((s) => ({ value: s.key, label: `${s.name}（${s.size}）` }))} />
              </Form.Item>
              <Row gutter={12}>
                <Col span={12}>
                  <Form.Item name="advertiser" label="广告主">
                    <Input maxLength={60} placeholder="品牌或频道名" />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="cta" label="按钮文字">
                    <Input maxLength={16} placeholder="了解更多" />
                  </Form.Item>
                </Col>
              </Row>
              <Form.Item name="title" label="标题" rules={[{ required: true, message: '请填写广告标题' }]}>
                <Input maxLength={60} showCount />
              </Form.Item>
              <Form.Item name="subtitle" label="副标题">
                <Input maxLength={120} showCount />
              </Form.Item>
              <Form.Item name="linkUrl" label="跳转链接" rules={[{ required: true, message: '请填写跳转链接' }, { type: 'url', message: '链接格式不正确' }]}>
                <Input placeholder="https://" />
              </Form.Item>
              <Row gutter={12}>
                <Col xs={24} sm={curSlot?.mobile ? 12 : 24}>
                  <Form.Item name="imageId" label="电脑端图片">
                    <ImageField hint={curSlot ? `建议 ${curSlot.size} 的 2 倍尺寸，PNG/JPG/WebP，≤1.5MB` : '先选择广告位'} />
                  </Form.Item>
                </Col>
                {curSlot?.mobile && (
                  <Col xs={24} sm={12}>
                    <Form.Item name="mobileImageId" label="手机端图片">
                      <ImageField hint={`建议 ${curSlot.mobile}；不传则手机上也用电脑端图片`} />
                    </Form.Item>
                  </Col>
                )}
              </Row>
              <Form.Item name="period" label="投放时间" rules={[{ required: true, message: '请选择开始时间' }]} extra="结束时间留空表示长期投放">
                <DatePicker.RangePicker showTime={{ format: 'HH:mm' }} format="YYYY-MM-DD HH:mm" allowEmpty={[false, true]} style={{ width: '100%' }} placeholder={['开始时间', '结束时间（可空）']} />
              </Form.Item>
              <Row gutter={12}>
                <Col xs={24} sm={12}>
                  <Form.Item name="lang" label="展示语言">
                    <Radio.Group optionType="button" options={Object.entries(LANG).map(([value, label]) => ({ value, label }))} />
                  </Form.Item>
                </Col>
                <Col xs={12} sm={6}>
                  <Form.Item name="weight" label="权重" tooltip="同一广告位有多条广告时，按权重随机展示">
                    <InputNumber min={1} max={100} style={{ width: '100%' }} />
                  </Form.Item>
                </Col>
                <Col xs={12} sm={6}>
                  <Form.Item name="enabled" label="启用" valuePropName="checked">
                    <Switch />
                  </Form.Item>
                </Col>
              </Row>
              <Form.Item name="note" label="备注（仅后台可见）">
                <Input.TextArea rows={2} maxLength={300} placeholder="合同号、价格、联系人等" />
              </Form.Item>
            </Form>
          </Col>
          <Col xs={24} md={11}>
            <div className="ad-prev-wrap">
              <div className="ad-prev-title">实时预览</div>
              <Preview slot={curSlot} v={watched} />
            </div>
          </Col>
        </Row>
      </Modal>
    </Space>
  );
}
