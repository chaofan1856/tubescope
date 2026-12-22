'use client';
import { useState } from 'react';
import { App, Button, Input, Segmented } from 'antd';
import { useT } from './LangProvider';

/** 名次徽章的嵌入代码，供博主放到自己的网站 */
export default function EmbedBadge({ id, title, base, scopes }: { id: string; title: string; base: string; scopes: { key: string; label: string }[] }) {
  const t = useT();
  const { message } = App.useApp();
  const [by, setBy] = useState(scopes[0].key);
  const qs = `by=${by}&hl=${t.lang}`;
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  const code = `<a href="${base}/channel/${id}"><img src="${base}/api/badge/${id}?${qs.replace('&', '&amp;')}" alt="${esc(title)} - TubeScope" height="24"></a>`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      message.success(t('代码已复制'));
    } catch {
      message.error(t('操作失败'));
    }
  };
  return (
    <section className="card ch-side">
      <b>{t('名次徽章')}</b>
      <p className="mute">{t('放到你的网站或主页，名次会自动更新。')}</p>
      {scopes.length > 1 && <Segmented size="small" value={by} onChange={(v) => setBy(String(v))} options={scopes.map((s) => ({ value: s.key, label: s.label }))} />}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img key={qs} src={`/api/badge/${id}?${qs}`} alt="" height={24} style={{ alignSelf: 'flex-start' }} />
      <Input.TextArea value={code} readOnly rows={3} aria-label={t('嵌入代码')} style={{ fontSize: 12, fontFamily: 'ui-monospace, monospace', direction: 'ltr' }} onFocus={(e) => e.target.select()} />
      <Button size="small" onClick={copy}>{t('复制代码')}</Button>
    </section>
  );
}
