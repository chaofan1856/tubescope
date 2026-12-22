'use client';
import { useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { App, AutoComplete, Button, Input } from 'antd';
import { CloseOutlined, LinkOutlined, SearchOutlined } from '@ant-design/icons';
import { ChannelAvatar } from './Bits';
import { useT } from './LangProvider';
import { fmtCount } from '@/lib/format';

type Item = { id: string; title: string; handle?: string | null; thumbnailUrl: string | null; subscriberCount?: number | null };

/** 选择要对比的频道。选中的频道写在网址里，复制链接就能分享结果 */
export default function ComparePicker({ picked, max }: { picked: Item[]; max: number }) {
  const t = useT();
  const router = useRouter();
  const { message } = App.useApp();
  const [q, setQ] = useState('');
  const [rows, setRows] = useState<Item[]>([]);
  const [pending, start] = useTransition();
  const seq = useRef(0);
  const ids = picked.map((p) => p.id);
  const go = (next: string[]) => start(() => router.push(next.length ? `/compare?ids=${next.join(',')}` : '/compare', { scroll: false }));

  useEffect(() => {
    const k = q.trim();
    const n = ++seq.current; // 只采用最后一次输入的结果
    if (!k) return setRows([]);
    const timer = setTimeout(async () => {
      try {
        const r = await fetch(`/api/channels/search?q=${encodeURIComponent(k)}`, { headers: { 'x-ts-list': '1' } });
        const j = r.ok ? await r.json() : { rows: [] };
        if (n === seq.current) setRows(j.rows);
      } catch {
        if (n === seq.current) setRows([]);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [q]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      message.success(t('链接已复制'));
    } catch {
      message.error(t('操作失败'));
    }
  };
  return (
    <section className="card cmp-pick" aria-busy={pending}>
      {picked.map((p) => (
        <span key={p.id} className="cmp-chip">
          <ChannelAvatar title={p.title} src={p.thumbnailUrl} size={24} />
          <b>{p.title}</b>
          <button type="button" aria-label={t('移除 {name}', { name: p.title })} onClick={() => go(ids.filter((x) => x !== p.id))}><CloseOutlined /></button>
        </span>
      ))}
      {picked.length < max && (
        <AutoComplete
          className="cmp-search"
          value={q}
          onChange={setQ}
          onSelect={(id: string) => {
            setQ('');
            setRows([]);
            go([...ids, id]);
          }}
          options={rows.filter((r) => !ids.includes(r.id)).map((r) => ({
            value: r.id,
            label: <span className="cmp-opt"><ChannelAvatar title={r.title} src={r.thumbnailUrl} size={24} /><span>{r.title}</span><small>{fmtCount(r.subscriberCount, t.lang)}</small></span>
          }))}
          notFoundContent={q.trim() ? t('没有找到频道') : null}
        >
          <Input prefix={<SearchOutlined />} placeholder={t('搜索频道名称或 @handle')} />
        </AutoComplete>
      )}
      {picked.length > 1 && <Button icon={<LinkOutlined />} onClick={copy}>{t('复制链接')}</Button>}
    </section>
  );
}
