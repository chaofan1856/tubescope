'use client';
import { useEffect, useState } from 'react';
import { App, Button, Card, Col, Form, Input, Modal, Row, Select, Switch, Table, Tag } from 'antd';

async function put(body: object) {
  const r = await fetch('/api/admin/seo', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error);
}

export default function SeoAdmin() {
  const { message } = App.useApp();
  const [templates, setTemplates] = useState<any[]>([]);
  const [editing, setEditing] = useState<any>(null);
  const [form] = Form.useForm();
  const [tForm] = Form.useForm();

  const load = () =>
    fetch('/api/admin/seo')
      .then((r) => r.json())
      .then((j) => {
        form.setFieldsValue(j.settings);
        setTemplates(j.templates);
      });
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function saveSettings() {
    const v = await form.validateFields();
    try {
      await put({ settings: v });
      message.success('已保存');
    } catch (e: any) {
      message.error(e.message);
    }
  }

  return (
    <Row gutter={[16, 16]}>
      <Col xs={24} xl={10}>
        <Card title="全站 SEO" extra={<Button type="primary" onClick={saveSettings}>保存</Button>}>
          <Form form={form} layout="vertical">
            <Form.Item name="siteName" label="网站名称" rules={[{ required: true }]}><Input /></Form.Item>
            <Form.Item name="siteUrl" label="网站地址（canonical / sitemap 使用）" rules={[{ required: true, type: 'url' }]}><Input placeholder="https://www.example.com" /></Form.Item>
            <Form.Item name="defaultDescription" label="默认描述"><Input.TextArea rows={3} showCount maxLength={300} /></Form.Item>
            <Form.Item name="ogImage" label="默认分享图（Open Graph，1200×630）"><Input placeholder="https://…/og.png" /></Form.Item>
            <Form.Item name="googleVerification" label="Google Search Console 验证码" tooltip="只填 content 里的值"><Input /></Form.Item>
            <Form.Item name="bingVerification" label="Bing 站长验证码（msvalidate.01）"><Input /></Form.Item>
            <Form.Item name="disallow" label="robots.txt 禁止抓取路径"><Select mode="tags" tokenSeparators={[',', ' ']} /></Form.Item>
            <div style={{ display: 'flex', gap: 32 }}>
              <Form.Item name="sitemapEnabled" label="生成 sitemap" valuePropName="checked"><Switch /></Form.Item>
              <Form.Item name="jsonLd" label="结构化数据（面包屑）" valuePropName="checked"><Switch /></Form.Item>
            </div>
          </Form>
          <div style={{ fontSize: 12, color: '#8c8c8c' }}>
            sitemap 索引：<a href="/sitemap.xml" target="_blank">/sitemap.xml</a>，分片为 /sitemap/0.xml、/sitemap/1.xml …（每份最多 45,000 条，已在 <a href="/robots.txt" target="_blank">robots.txt</a> 中声明）
          </div>
        </Card>
      </Col>
      <Col xs={24} xl={14}>
        <Card title="页面标题与描述模板">
          <Table scroll={{ x: 'max-content' }}
            rowKey="key"
            size="small"
            pagination={false}
            dataSource={templates}
            columns={[
              { title: '页面', dataIndex: 'name', width: 100 },
              { title: '标题模板', dataIndex: 'title', ellipsis: true },
              { title: '收录', dataIndex: 'noindex', width: 70, render: (n) => (n ? <Tag>noindex</Tag> : <Tag color="green">收录</Tag>) },
              { title: '', key: 'op', width: 60, render: (_, r) => <a onClick={() => { setEditing(r); tForm.setFieldsValue(r); }}>编辑</a> }
            ]}
          />
          <div style={{ fontSize: 12, color: '#8c8c8c', marginTop: 12 }}>排行榜页带多个筛选、翻页或排序时自动 noindex，避免重复内容。</div>
        </Card>
      </Col>
      <Modal
        open={!!editing}
        width={640}
        title={`编辑模板：${editing?.name || ''}`}
        onCancel={() => setEditing(null)}
        onOk={async () => {
          const v = await tForm.validateFields();
          try {
            await put({ template: { pageType: editing.key, ...v } });
            message.success('已保存');
            setEditing(null);
            load();
          } catch (e: any) {
            message.error(e.message);
          }
        }}
      >
        {editing && (
          <>
            <p style={{ color: '#595959' }}>
              可用变量：{editing.vars.map((v: string) => <Tag key={v}>{`{${v}}`}</Tag>)}
            </p>
            <Form form={tForm} layout="vertical">
              <Form.Item name="title" label="标题" rules={[{ required: true }]}><Input showCount maxLength={200} /></Form.Item>
              <Form.Item name="description" label="描述"><Input.TextArea rows={3} showCount maxLength={400} /></Form.Item>
              <Form.Item name="noindex" label="不允许搜索引擎收录（noindex）" valuePropName="checked"><Switch /></Form.Item>
            </Form>
          </>
        )}
      </Modal>
    </Row>
  );
}
