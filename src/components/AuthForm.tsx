'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { App, Button, Card, Form, Input, Tabs } from 'antd';
import { LockOutlined, MailOutlined, SafetyOutlined } from '@ant-design/icons';
import { LogoMark } from './Logo';
import { useT } from './LangProvider';

async function post(url: string, body: unknown, fallback = '请求失败') {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || fallback);
  return j;
}

export default function AuthForm({ initialTab, next }: { initialTab: 'login' | 'register'; next: string }) {
  const [tab, setTab] = useState(initialTab);
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [regForm] = Form.useForm();
  const router = useRouter();
  const { message } = App.useApp();
  const t = useT();

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown(cooldown - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  async function login(v: any) {
    setLoading(true);
    try {
      await post('/api/auth/login', v, t('请求失败'));
      message.success(t('登录成功'));
      router.push(next);
      router.refresh();
    } catch (e: any) {
      message.error(e.message);
    } finally {
      setLoading(false);
    }
  }

  async function sendCode() {
    try {
      const email = await regForm.validateFields(['email']).then((v) => v.email);
      const j = await post('/api/auth/send-code', { email }, t('请求失败'));
      setCooldown(60);
      message.success(j.dev ? t('未配置 Resend：验证码已打印在服务器控制台') : t('验证码已发送，请查收邮件'));
    } catch (e: any) {
      if (e?.message) message.error(e.message);
    }
  }

  async function register(v: any) {
    setLoading(true);
    try {
      await post('/api/auth/register', v, t('请求失败'));
      message.success(t('注册成功'));
      router.push(next);
      router.refresh();
    } catch (e: any) {
      message.error(e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="rise" style={{ width: '100%', maxWidth: 440, borderRadius: 20 }} styles={{ body: { padding: 32 } }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
        <LogoMark size={34} />
        <b style={{ fontSize: 20 }}>TubeScope</b>
      </div>
      <p className="mute" style={{ marginTop: 0 }}>{t('登录后可以收藏频道、保存筛选条件、提交收录并接收每周周报。')}</p>
      <Tabs
        activeKey={tab}
        onChange={(k) => setTab(k as any)}
        items={[
          {
            key: 'login',
            label: t('登录'),
            children: (
              <Form layout="vertical" onFinish={login} requiredMark={false} size="large">
                <Form.Item name="email" label={t('邮箱')} rules={[{ required: true, type: 'email', message: t('请输入有效邮箱') }]}>
                  <Input prefix={<MailOutlined />} autoComplete="email" />
                </Form.Item>
                <Form.Item name="password" label={t('密码')} rules={[{ required: true, message: t('请输入密码') }]}>
                  <Input.Password prefix={<LockOutlined />} autoComplete="current-password" />
                </Form.Item>
                <Button type="primary" htmlType="submit" block loading={loading}>
                  {t('登录')}
                </Button>
              </Form>
            )
          },
          {
            key: 'register',
            label: t('注册'),
            children: (
              <Form form={regForm} layout="vertical" onFinish={register} requiredMark={false} size="large">
                <Form.Item name="email" label={t('邮箱')} rules={[{ required: true, type: 'email', message: t('请输入有效邮箱') }]}>
                  <Input prefix={<MailOutlined />} autoComplete="email" />
                </Form.Item>
                <Form.Item label={t('邮箱验证码')} required>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <Form.Item name="code" noStyle rules={[{ required: true, len: 6, message: t('请输入 6 位验证码') }]}>
                      <Input prefix={<SafetyOutlined />} maxLength={6} inputMode="numeric" />
                    </Form.Item>
                    <Button onClick={sendCode} disabled={cooldown > 0}>
                      {cooldown > 0 ? t('{n} 秒后重发', { n: cooldown }) : t('发送验证码')}
                    </Button>
                  </div>
                </Form.Item>
                <Form.Item name="password" label={t('设置密码')} rules={[{ required: true, min: 8, message: t('密码至少 8 位') }]}>
                  <Input.Password prefix={<LockOutlined />} autoComplete="new-password" />
                </Form.Item>
                <Button type="primary" htmlType="submit" block loading={loading}>
                  {t('注册')}
                </Button>
              </Form>
            )
          }
        ]}
      />
    </Card>
  );
}
