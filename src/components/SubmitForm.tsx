'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Alert, App, Button, Card, Form, Input, Result, Segmented, Select, Switch } from 'antd';
import { AI_SUBCATEGORIES } from '@/lib/constants';
import { fmtCount } from '@/lib/format';
import { ChannelAvatar } from './Bits';
import { useT } from './LangProvider';

type Opt = { value: string; label: string };
type Lookup = { found: 'indexed' | 'youtube' | 'none'; channel?: { id?: string; title: string; handle?: string | null; subscriberCount?: number | null; thumbnailUrl?: string | null }; message?: string };

const TYPES = [
  { value: 'ADD', label: '提交收录' },
  { value: 'CLAIM', label: '认领频道' },
  { value: 'CORRECTION', label: '信息纠错' }
];

export default function SubmitForm({ initialType, initialUrl, channel, countries, categories }: { initialType: 'ADD' | 'CLAIM' | 'CORRECTION'; initialUrl: string; channel: { id: string; title: string } | null; countries: Opt[]; categories: Opt[] }) {
  const [type, setType] = useState(initialType);
  const [lookup, setLookup] = useState<Lookup | null>(null);
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState<{ code?: string; applied?: boolean } | null>(null);
  const [form] = Form.useForm();
  const { message } = App.useApp();
  const t = useT();
  const types = TYPES.map((o) => ({ value: o.value, label: t(o.label) }));

  async function check() {
    const url = form.getFieldValue('channelUrl');
    if (!url) return null;
    setChecking(true);
    try {
      const r = await fetch(`/api/channels/lookup?q=${encodeURIComponent(url)}`);
      const j = { ...(await r.json()), url };
      setLookup(j);
      return j as Lookup & { url: string };
    } finally {
      setChecking(false);
    }
  }

  async function submit(v: any) {
    setSaving(true);
    try {
      // 频道 ID 必须和当前填写的链接一致：链接改过（或识别结果是旧链接的）就重新识别，不用页面带进来的频道
      let cur: any = lookup && (lookup as any).url === v.channelUrl ? lookup : null;
      if (type !== 'ADD' && !cur && !(channel && v.channelUrl === initialUrl)) cur = await check();
      const channelId = channel && v.channelUrl === initialUrl ? channel.id : cur?.channel?.id;
      const payload =
        type === 'CORRECTION'
          ? { countryCode: v.countryCode, categorySlug: v.categorySlug, isAi: v.isAi, aiSubcategory: v.aiSubcategory, isChinese: v.isChinese }
          : undefined;
      const r = await fetch('/api/submissions', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ type, channelUrl: v.channelUrl, channelId, note: v.note, payload })
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      setDone({ code: j.claimCode, applied: j.applied });
    } catch (e: any) {
      message.error(e.message || t('提交失败'));
    } finally {
      setSaving(false);
    }
  }

  if (done) {
    return (
      <Card className="rise" style={{ borderRadius: 20 }}>
        <Result
          status="success"
          title={done.applied !== undefined ? (done.applied ? t('已修改，立即生效') : t('已提交，没有需要修改的字段')) : t('已提交，等待审核')}
          subTitle={
            done.code ? (
              <span>
                {t('请把验证码 {code} 临时加到频道简介中，管理员核对后通过认领。验证完成后即可删除。')
                  .split('{code}')
                  .map((part, i) => (i ? [<b key={i} style={{ fontSize: 18, color: '#0E1222' }}>{done.code}</b>, part] : part))}
              </span>
            ) : done.applied !== undefined ? (
              t('你是该频道的认领人，修改无需审核，周更采集不会覆盖。')
            ) : (
              t('审核结果会通过邮件通知你，也可以在个人中心查看进度。')
            )
          }
          extra={[
            <Link key="a" href="/account">
              <Button type="primary">{t('查看我的提交')}</Button>
            </Link>,
            <Button key="b" onClick={() => { setDone(null); form.resetFields(); setLookup(null); }}>{t('继续提交')}</Button>
          ]}
        />
      </Card>
    );
  }

  return (
    <Card className="rise" style={{ borderRadius: 20 }} styles={{ body: { padding: 28 } }}>
      <h1 className="h1" style={{ fontSize: 28 }}>{t('提交收录')}</h1>
      <p className="sub" style={{ marginBottom: 20 }}>{t('收录新频道、认领你的频道，或者纠正错误信息')}</p>
      <Segmented block value={type} onChange={(v) => setType(v as any)} options={types} style={{ marginBottom: 24 }} />
      {channel && type !== 'ADD' && <Alert type="info" showIcon message={t('针对频道：{title}', { title: channel.title })} style={{ marginBottom: 16 }} />}
      <Form form={form} layout="vertical" onFinish={submit} initialValues={{ channelUrl: initialUrl }} requiredMark={false} size="large">
        <Form.Item label={t('频道链接、@handle 或频道 ID')} required>
          <div style={{ display: 'flex', gap: 8 }}>
            <Form.Item name="channelUrl" noStyle rules={[{ required: true, message: t('请填写频道链接') }]}>
              <Input placeholder="https://www.youtube.com/@handle" onBlur={check} />
            </Form.Item>
            <Button onClick={check} loading={checking}>{t('识别')}</Button>
          </div>
        </Form.Item>
        {lookup && (
          <div className="fade" style={{ marginBottom: 20 }}>
            {lookup.channel ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 14, borderRadius: 12, background: '#F6F7FB' }}>
                <ChannelAvatar title={lookup.channel.title} src={lookup.channel.thumbnailUrl} size={44} />
                <div style={{ flex: 1 }}>
                  <b>{lookup.channel.title}</b>
                  <div className="mute" style={{ fontSize: 13 }}>
                    {lookup.channel.handle || ''} · {t('订阅 {n}', { n: fmtCount(lookup.channel.subscriberCount, t.lang) })}
                  </div>
                </div>
                {lookup.found === 'indexed' ? <Link href={`/channel/${lookup.channel.id}`}>{t('已收录 →')}</Link> : <span className="mute">{t('未收录')}</span>}
              </div>
            ) : (
              <Alert type="warning" showIcon message={lookup.message || t('没有识别到频道，提交后由管理员人工核对')} />
            )}
            {type === 'ADD' && lookup.found === 'indexed' && <Alert style={{ marginTop: 8 }} type="info" showIcon message={t('这个频道已经收录，可以切换到「认领」或「纠错」')} />}
            {type === 'ADD' && lookup.channel?.subscriberCount !== undefined && lookup.channel?.subscriberCount !== null && lookup.channel.subscriberCount < 50_000 && (
              <Alert style={{ marginTop: 8 }} type="warning" showIcon message={t('订阅数不足 5 万，提交后会先进入观察池，达到 5 万后自动上榜')} />
            )}
          </div>
        )}

        {type === 'CORRECTION' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', gap: 12 }}>
            <Form.Item name="countryCode" label={t('正确的国家/地区')}>
              <Select allowClear showSearch optionFilterProp="label" options={countries} placeholder={t('不修改')} />
            </Form.Item>
            <Form.Item name="categorySlug" label={t('正确的分类')}>
              <Select allowClear showSearch optionFilterProp="label" options={categories} placeholder={t('不修改')} />
            </Form.Item>
            <Form.Item name="isAi" label={t('是 AI 博主')} valuePropName="checked">
              <Switch />
            </Form.Item>
            <Form.Item name="isChinese" label={t('是中文博主')} valuePropName="checked">
              <Switch />
            </Form.Item>
            <Form.Item name="aiSubcategory" label={t('AI 子类')}>
              <Select allowClear options={AI_SUBCATEGORIES.map((s) => ({ value: s, label: t(s) }))} placeholder={t('不修改')} />
            </Form.Item>
          </div>
        )}
        <Form.Item name="note" label={type === 'CLAIM' ? t('联系方式 / 说明（可选）') : t('补充说明（可选）')}>
          <Input.TextArea rows={3} maxLength={1000} showCount />
        </Form.Item>
        <Button type="primary" htmlType="submit" loading={saving} block>
          {t('提交')}
        </Button>
      </Form>
    </Card>
  );
}
