'use client';
import { useEffect, useState } from 'react';
import { App, Button, Card, Col, Form, Input, InputNumber, Modal, Popconfirm, Row, Select, Space, Table } from 'antd';

async function post(body: object) {
  const r = await fetch('/api/admin/taxonomy', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error);
}

export default function TaxonomyAdmin() {
  const { message } = App.useApp();
  const [data, setData] = useState<{ categories: any[]; countries: any[] }>({ categories: [], countries: [] });
  const [catEdit, setCatEdit] = useState<any>(null);
  const [cEdit, setCEdit] = useState<any>(null);
  const [catForm] = Form.useForm();
  const [cForm] = Form.useForm();

  const load = () =>
    fetch('/api/admin/taxonomy')
      .then(async (r) => {
        const j = await r.json().catch(() => ({}));
        if (!r.ok || !Array.isArray(j.categories)) throw new Error(j.error || '加载失败');
        setData(j);
      })
      .catch((e) => message.error(e.message || '加载失败'));
  useEffect(() => {
    load();
  }, []);

  const tops = data.categories.filter((c) => !c.parentId);
  const tree = tops.map((t) => ({ ...t, children: data.categories.filter((c) => c.parentId === t.id).length ? data.categories.filter((c) => c.parentId === t.id) : undefined }));

  async function run(fn: () => Promise<void>, ok = '已保存') {
    try {
      await fn();
      message.success(ok);
      load();
      return true;
    } catch (e: any) {
      message.error(e.message);
      return false;
    }
  }

  return (
    <Row gutter={16}>
      <Col xs={24} xl={14}>
        <Card title="分类" extra={<Button type="primary" onClick={() => { setCatEdit({}); catForm.resetFields(); }}>新建分类</Button>}>
          <Table scroll={{ x: 'max-content' }}
            rowKey="id"
            size="small"
            pagination={false}
            dataSource={tree}
            columns={[
              { title: '名称', dataIndex: 'name' },
              { title: '英文名', dataIndex: 'nameEn', render: (v) => v || <span style={{ color: '#bbb' }}>—</span> },
              { title: 'slug', dataIndex: 'slug', render: (s) => <code>{s}</code> },
              { title: '频道数', dataIndex: 'channels', width: 80, align: 'right' },
              { title: '排序', dataIndex: 'sort', width: 60 },
              {
                title: '',
                key: 'op',
                width: 110,
                render: (_, r) => (
                  <Space>
                    <a onClick={() => { setCatEdit(r); catForm.setFieldsValue(r); }}>编辑</a>
                    <Popconfirm title="确定删除这个分类？" onConfirm={() => run(() => post({ kind: 'category', op: 'delete', id: r.id }), '已删除')}>
                      <a>删除</a>
                    </Popconfirm>
                  </Space>
                )
              }
            ]}
          />
        </Card>
      </Col>
      <Col xs={24} xl={10}>
        <Card title="国家/地区" extra={<Button type="primary" onClick={() => { setCEdit({}); cForm.resetFields(); }}>新增</Button>}>
          <Table scroll={{ x: 'max-content' }}
            rowKey="code"
            size="small"
            pagination={{ pageSize: 30 }}
            dataSource={data.countries}
            columns={[
              { title: '代码', dataIndex: 'code', width: 70 },
              { title: '名称', dataIndex: 'name' },
              { title: '频道数', dataIndex: 'channels', width: 80, align: 'right' },
              { title: '排序', dataIndex: 'sort', width: 60 },
              {
                title: '',
                key: 'op',
                width: 110,
                render: (_, r) => (
                  <Space>
                    <a onClick={() => { setCEdit(r); cForm.setFieldsValue(r); }}>编辑</a>
                    <Popconfirm title="确定删除？" onConfirm={() => run(() => post({ kind: 'country', op: 'delete', code: r.code }), '已删除')}>
                      <a>删除</a>
                    </Popconfirm>
                  </Space>
                )
              }
            ]}
          />
        </Card>
      </Col>
      <Modal
        open={!!catEdit}
        title={catEdit?.id ? '编辑分类' : '新建分类'}
        onCancel={() => setCatEdit(null)}
        onOk={async () => {
          const v = await catForm.validateFields();
          if (await run(() => post({ kind: 'category', op: catEdit.id ? 'update' : 'create', id: catEdit.id, ...v, parentId: v.parentId ?? null }))) setCatEdit(null);
        }}
      >
        <Form form={catForm} layout="vertical">
          <Form.Item name="name" label="名称" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="nameEn" label="英文名" tooltip="英文界面显示；不填则显示中文名"><Input placeholder="例如 Gaming" /></Form.Item>
          <Form.Item name="slug" label="slug（用于网址，如 science-tech）" rules={[{ required: true, pattern: /^[a-z0-9-]+$/, message: '小写字母、数字、短横线' }]}><Input /></Form.Item>
          <Form.Item name="parentId" label="上级分类（不选为一级分类）" extra={catEdit?.id && data.categories.some((c) => c.parentId === catEdit.id) ? '该分类下有子分类，不能再设上级（只支持两级）' : undefined}><Select allowClear disabled={!!catEdit?.id && data.categories.some((c) => c.parentId === catEdit.id)} options={tops.filter((t) => t.id !== catEdit?.id).map((t) => ({ value: t.id, label: t.name }))} /></Form.Item>
          <Form.Item name="sort" label="排序（小的在前）"><InputNumber /></Form.Item>
        </Form>
      </Modal>
      <Modal
        open={!!cEdit}
        title={cEdit?.code ? '编辑国家/地区' : '新增国家/地区'}
        onCancel={() => setCEdit(null)}
        onOk={async () => {
          const v = await cForm.validateFields();
          if (await run(() => post({ kind: 'country', op: cEdit.code ? 'update' : 'create', ...v, code: v.code.toUpperCase() }))) setCEdit(null);
        }}
      >
        <Form form={cForm} layout="vertical">
          <Form.Item name="code" label="ISO 两位代码" rules={[{ required: true, len: 2 }]}><Input disabled={!!cEdit?.code} /></Form.Item>
          <Form.Item name="name" label="中文名称" rules={[{ required: true }]}><Input /></Form.Item>
          <p style={{ color: '#8c8c8c', fontSize: 12, marginTop: -8 }}>英文界面按国家代码自动显示英文名。</p>
          <Form.Item name="sort" label="排序（小的在前）"><InputNumber /></Form.Item>
        </Form>
      </Modal>
    </Row>
  );
}
