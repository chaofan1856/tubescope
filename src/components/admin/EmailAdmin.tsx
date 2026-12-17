'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Alert, App, Button, Card, Col, Descriptions, Form, Input, Modal, Row, Select, Space, Steps, Switch, Table, Tabs, Tag, Typography } from 'antd';
import { CheckCircleFilled, ExclamationCircleFilled } from '@ant-design/icons';
import dayjs from 'dayjs';

const STATUS_COLOR: Record<string, string> = { sent: 'blue', delivered: 'green', opened: 'cyan', clicked: 'cyan', bounced: 'red', complained: 'red', failed: 'red', delayed: 'orange', queued: 'default', dev_logged: 'default' };

async function call(url: string, method: string, body?: object) {
  const r = await fetch(url, { method, headers: body ? { 'content-type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || '请求失败');
  return j;
}

export default function EmailAdmin({ templates, logs }: { templates: any[]; logs: any[] }) {
  const { message } = App.useApp();
  const router = useRouter();
  const [cfg, setCfg] = useState<any>(null);
  const [domains, setDomains] = useState<any[] | null>(null);
  const [domainErr, setDomainErr] = useState('');
  const [testTo, setTestTo] = useState('');
  const [testTpl, setTestTpl] = useState<string | undefined>();
  const [tpl, setTpl] = useState<any>(null);
  const [form] = Form.useForm();
  const [tForm] = Form.useForm();
  const previewHtml = Form.useWatch('html', tForm);

  const load = async () => {
    const j = await call('/api/admin/settings/resend', 'GET');
    setCfg(j);
    form.setFieldsValue({ fromName: j.fromName, fromEmail: j.fromEmail, replyTo: j.replyTo, unsubscribeLink: j.unsubscribeLink, apiKey: '', webhookSecret: '' });
  };
  useEffect(() => {
    load().catch((e) => message.error(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function save() {
    const v = await form.validateFields();
    try {
      await call('/api/admin/settings/resend', 'PUT', v);
      message.success('已保存');
      load();
    } catch (e: any) {
      message.error(e.message);
    }
  }

  async function loadDomains() {
    setDomainErr('');
    try {
      const j = await call('/api/admin/email/domains', 'GET');
      setDomains(j.domains);
    } catch (e: any) {
      setDomainErr(e.message);
    }
  }

  async function sendTest() {
    try {
      const j = await call('/api/admin/email/test', 'POST', { to: testTo, template: testTpl });
      message.success(j.dev ? '未配置 API Key：邮件内容已打印到服务器控制台' : '已发送，请查收');
      router.refresh();
    } catch (e: any) {
      message.error(e.message);
    }
  }

  const ok = (b: boolean) => (b ? <CheckCircleFilled style={{ color: '#52c41a' }} /> : <ExclamationCircleFilled style={{ color: '#faad14' }} />);
  const verified = domains?.some((d) => d.status === 'verified' && cfg?.fromEmail?.endsWith('@' + d.name));

  async function saveTpl() {
    const v = await tForm.validateFields();
    try {
      await call(`/api/admin/email/templates/${tpl.key}`, 'PUT', v);
      message.success('模板已保存');
      setTpl(null);
      router.refresh();
    } catch (e: any) {
      message.error(e.message);
    }
  }

  return (
    <>
    <Tabs
      items={[
        {
          key: 'config',
          label: 'Resend 配置',
          children: (
            <Row gutter={[16, 16]}>
              <Col xs={24} xl={10}>
                <Card title="需要准备的 Resend 信息">
                  <Steps
                    direction="vertical"
                    size="small"
                    current={-1}
                    items={[
                      { title: <Space>{ok(!!cfg?.apiKeyMasked)}注册 Resend 并创建 API Key</Space>, description: '在 resend.com → API Keys 创建。选 Full access 可以在本页查看域名验证状态；只选 Sending access 也能发信。' },
                      { title: <Space>{ok(!!verified)}添加并验证发信域名</Space>, description: '在 Resend → Domains 添加你能管理 DNS 的域名（建议用子域名，如 mail.你的域名）。按提示在 DNS 加 SPF（TXT/MX）和 DKIM（TXT）记录，可选 DMARC。验证通过后才能给任意邮箱发信。' },
                      { title: <Space>{ok(!!cfg?.fromEmail)}设置发件人</Space>, description: '发件邮箱必须属于已验证的域名，如 noreply@mail.你的域名；发件人名称如 TubeScope。' },
                      { title: <Space>{ok(!!cfg?.replyTo)}回复地址（可选）</Space>, description: '用户回复邮件时送达的真实邮箱，如 support@你的域名。' },
                      { title: <Space>{ok(!!cfg?.webhookSecretMasked)}配置 Webhook（可选，用于投递状态）</Space>, description: <span>在 Resend → Webhooks 添加地址 <Typography.Text copyable code>{cfg?.webhookUrl}</Typography.Text>，勾选 email.* 事件，把生成的 Signing Secret（whsec_ 开头）填到右侧。</span> }
                    ]}
                  />
                </Card>
              </Col>
              <Col xs={24} xl={14}>
                <Card title="发信设置" extra={<Button type="primary" onClick={save}>保存</Button>}>
                  {cfg?.apiKeySource === 'env' && <Alert style={{ marginBottom: 12 }} type="info" showIcon message="当前使用环境变量 RESEND_API_KEY；在这里填写后以后台为准。" />}
                  <Form form={form} layout="vertical">
                    <Form.Item name="apiKey" label={<span>API Key {cfg?.apiKeyMasked && <Tag>{cfg.apiKeyMasked}</Tag>}</span>} extra="留空表示不修改；填 - 表示清除。保存后加密存储，页面只显示掩码。">
                      <Input.Password placeholder="re_xxxxxxxx" autoComplete="off" />
                    </Form.Item>
                    <Row gutter={12}>
                      <Col span={12}>
                        <Form.Item name="fromName" label="发件人名称" rules={[{ required: true }]}><Input /></Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item name="fromEmail" label="发件邮箱" rules={[{ type: 'email' }]}><Input placeholder="noreply@mail.example.com" /></Form.Item>
                      </Col>
                    </Row>
                    <Form.Item name="replyTo" label="回复地址" rules={[{ type: 'email' }]}><Input placeholder="support@example.com" /></Form.Item>
                    <Form.Item name="webhookSecret" label={<span>Webhook Signing Secret {cfg?.webhookSecretMasked && <Tag>{cfg.webhookSecretMasked}</Tag>}</span>} extra="留空表示不修改；填 - 表示清除。">
                      <Input.Password placeholder="whsec_xxxxxxxx" autoComplete="off" />
                    </Form.Item>
                    <Form.Item name="unsubscribeLink" label="周报邮件附带退订说明" valuePropName="checked"><Switch /></Form.Item>
                  </Form>
                  <Descriptions size="small" column={1}>
                    <Descriptions.Item label="Webhook 最近回调">{cfg?.webhookLast ? `${dayjs(cfg.webhookLast.at).format('YYYY-MM-DD HH:mm')} · ${cfg.webhookLast.type}` : '尚未收到'}</Descriptions.Item>
                    <Descriptions.Item label="近 30 天">{cfg?.stats && Object.keys(cfg.stats).length ? Object.entries(cfg.stats).map(([k, v]) => <Tag key={k} color={STATUS_COLOR[k]}>{k} {String(v)}</Tag>) : '无发信记录'}</Descriptions.Item>
                  </Descriptions>
                </Card>
                <Card title="发送测试邮件" style={{ marginTop: 16 }}>
                  <Space.Compact style={{ width: '100%' }}>
                    <Input placeholder="收件邮箱" value={testTo} onChange={(e) => setTestTo(e.target.value)} />
                    <Select allowClear placeholder="纯文本测试" style={{ width: 180 }} value={testTpl} onChange={setTestTpl} options={templates.map((t) => ({ value: t.key, label: t.name }))} />
                    <Button type="primary" onClick={sendTest} disabled={!testTo}>发送</Button>
                  </Space.Compact>
                </Card>
              </Col>
            </Row>
          )
        },
        {
          key: 'domains',
          label: '域名验证',
          children: (
            <Card title="Resend 发信域名" extra={<Button onClick={loadDomains}>从 Resend 读取</Button>}>
              {domainErr && <Alert type="warning" showIcon message={domainErr} style={{ marginBottom: 12 }} />}
              {domains === null && !domainErr && <Typography.Text type="secondary">点击右上角读取域名及需要添加的 DNS 记录</Typography.Text>}
              {domains?.length === 0 && <Alert type="info" showIcon message="还没有添加域名，请先到 Resend 控制台 → Domains 添加" />}
              {domains?.map((d) => (
                <Card key={d.id} type="inner" style={{ marginBottom: 12 }} title={<Space>{d.name}<Tag color={d.status === 'verified' ? 'green' : 'orange'}>{d.status}</Tag><Tag>{d.region}</Tag></Space>}>
                  <Table scroll={{ x: 'max-content' }}
                    size="small"
                    rowKey={(r: any) => `${r.record}-${r.name}-${r.type}`}
                    pagination={false}
                    dataSource={d.records}
                    columns={[
                      { title: '用途', dataIndex: 'record', width: 80 },
                      { title: '类型', dataIndex: 'type', width: 70 },
                      { title: '主机记录', dataIndex: 'name', render: (v) => <Typography.Text copyable>{v}</Typography.Text> },
                      { title: '值', dataIndex: 'value', ellipsis: true, render: (v) => <Typography.Text copyable ellipsis style={{ maxWidth: 320 }}>{v}</Typography.Text> },
                      { title: '优先级', dataIndex: 'priority', width: 70 },
                      { title: '状态', dataIndex: 'status', width: 90, render: (s) => <Tag color={s === 'verified' ? 'green' : 'orange'}>{s}</Tag> }
                    ]}
                  />
                </Card>
              ))}
            </Card>
          )
        },
        {
          key: 'templates',
          label: '邮件模板',
          children: (
            <Card>
              <Table scroll={{ x: 'max-content' }}
                rowKey="key"
                pagination={false}
                dataSource={templates}
                columns={[
                  { title: '模板', dataIndex: 'name', width: 140 },
                  { title: 'key', dataIndex: 'key', width: 160, render: (k) => <code>{k}</code> },
                  { title: '主题', dataIndex: 'subject', ellipsis: true },
                  { title: '状态', dataIndex: 'enabled', width: 80, render: (e) => (e ? <Tag color="green">启用</Tag> : <Tag>停用</Tag>) },
                  { title: '', key: 'op', width: 60, render: (_, r) => <a onClick={() => { setTpl(r); tForm.setFieldsValue(r); }}>编辑</a> }
                ]}
              />
              <Typography.Paragraph type="secondary" style={{ marginTop: 12, fontSize: 12 }}>
                变量用 {'{{变量名}}'}：通用 siteName、siteUrl；验证码 code；周报 week、list；审核结果 channel、type、result、note。
              </Typography.Paragraph>
            </Card>
          )
        },
        {
          key: 'logs',
          label: '发送日志',
          children: (
            <Card>
              <Table
                rowKey="id"
                size="small"
                dataSource={logs}
                scroll={{ x: 900 }}
                columns={[
                  { title: '时间', dataIndex: 'createdAt', width: 150, render: (d) => dayjs(d).format('MM-DD HH:mm:ss') },
                  { title: '收件人', dataIndex: 'to', width: 220, ellipsis: true },
                  { title: '主题', dataIndex: 'subject', ellipsis: true },
                  { title: '模板', dataIndex: 'templateKey', width: 140 },
                  { title: '状态', dataIndex: 'status', width: 100, render: (s) => <Tag color={STATUS_COLOR[s]}>{s}</Tag> },
                  { title: '错误', dataIndex: 'error', ellipsis: true }
                ]}
              />
            </Card>
          )
        }
      ]}
    />
    <Modal open={!!tpl} width={760} title={`编辑模板：${tpl?.name || ''}`} onCancel={() => setTpl(null)} onOk={saveTpl} okText="保存">
      <Form form={tForm} layout="vertical">
        <Form.Item name="name" label="名称" rules={[{ required: true }]}><Input /></Form.Item>
        <Form.Item name="subject" label="主题" rules={[{ required: true }]}><Input /></Form.Item>
        <Form.Item name="html" label="HTML 内容" rules={[{ required: true }]}><Input.TextArea rows={10} style={{ fontFamily: 'monospace' }} /></Form.Item>
        <Form.Item name="enabled" label="启用" valuePropName="checked"><Switch /></Form.Item>
      </Form>
      {tpl && (
        <>
          <div style={{ fontSize: 12, color: '#8c8c8c', marginBottom: 6 }}>预览（变量未替换）</div>
          <div style={{ border: '1px solid #f0f0f0', borderRadius: 8, padding: 12 }} dangerouslySetInnerHTML={{ __html: previewHtml || '' }} />
        </>
      )}
    </Modal>
    </>
  );
}
