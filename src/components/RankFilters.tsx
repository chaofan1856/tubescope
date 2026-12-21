'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { App, Badge, Button, Checkbox, Drawer, Input, InputNumber, Select, Space, Tag } from 'antd';
import { FilterOutlined } from '@ant-design/icons';
import { LANGUAGES, SUB_RANGES } from '@/lib/constants';
import type { RankQuery } from '@/lib/rank';
import { useT } from './LangProvider';

type Opt = { value: string; label: string };

const HOT_COUNTRIES = ['IN', 'US', 'BR', 'ID', 'MX', 'KR', 'JP'];

function toSearch(q: RankQuery) {
  const p = new URLSearchParams();
  if (q.country.length) p.set('country', q.country.join(','));
  if (q.cat) p.set('cat', q.cat);
  if (q.range) p.set('range', q.range);
  if (q.min !== undefined && q.min !== null) p.set('min', String(q.min));
  if (q.max !== undefined && q.max !== null) p.set('max', String(q.max));
  if (q.rate !== undefined && q.rate !== null) p.set('rate', String(q.rate));
  if (q.recent !== undefined && q.recent !== null) p.set('recent', String(q.recent));
  if (q.lang) p.set('lang', q.lang);
  if (q.hideHidden) p.set('hideHidden', '1');
  if (q.newOnly) p.set('newOnly', '1');
  if (q.chinese) p.set('chinese', '1');
  if (q.region) p.set('region', q.region);
  if (q.ai) p.set('ai', '1');
  if (q.aiSub) p.set('aiSub', q.aiSub);
  if (q.q) p.set('q', q.q);
  if (q.sort && q.sort !== 'subs') p.set('sort', q.sort);
  return p.toString();
}

export default function RankFilters({ initial, countries, categories, loggedIn }: { initial: RankQuery; countries: Opt[]; categories: Opt[]; loggedIn: boolean }) {
  const router = useRouter();
  const t = useT();
  const { message, modal } = App.useApp();
  const [q, setQ] = useState<RankQuery>(initial);
  const [open, setOpen] = useState(false);
  // 已生效的数值 / 勾选类条件数量；有的话默认展开
  const advanced = [initial.min != null || initial.max != null, initial.rate != null, initial.recent != null, initial.hideHidden, initial.newOnly, initial.chinese].filter(Boolean).length;
  const [more, setMore] = useState(advanced > 0);
  const set = (patch: Partial<RankQuery>) => setQ((s) => ({ ...s, ...patch }));
  const apply = (next = q) => {
    setOpen(false);
    router.push(`/rank?${toSearch(next)}`);
  };
  const reset = () => {
    const n = { ...initial, country: [], cat: '', range: '', min: undefined, max: undefined, rate: undefined, recent: undefined, lang: '', hideHidden: false, newOnly: false, chinese: false, region: '', ai: false, aiSub: '', q: '' };
    setQ(n);
    apply(n);
  };
  // 已生效（URL 中）的筛选项数量，用于移动端按钮角标
  const active = [initial.country.length > 0, !!initial.cat, !!initial.range || initial.min != null || initial.max != null, initial.rate != null, initial.recent != null, !!initial.lang, initial.hideHidden, initial.newOnly, initial.chinese].filter(Boolean).length;
  const name = (code: string) => countries.find((c) => c.value === code)?.label || code;

  function toggleCountry(code: string) {
    const next = { ...q, country: q.country.includes(code) ? q.country.filter((c) => c !== code) : [...q.country, code] };
    setQ(next);
    apply(next);
  }

  async function save() {
    if (!loggedIn) return message.info(t('登录后可以保存筛选条件'));
    let nameInput = '';
    modal.confirm({
      title: t('保存筛选条件'),
      content: <Input placeholder={t('例如：印度音乐头部')} onChange={(e) => (nameInput = e.target.value)} />,
      okText: t('保存'),
      cancelText: t('取消'),
      onOk: async () => {
        const r = await fetch('/api/saved-filters', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: nameInput || t('未命名筛选'), query: toSearch(q) }) });
        const j = await r.json();
        if (!r.ok) throw new Error(j.error);
        message.success(t('已保存，可在个人中心快速打开'));
      }
    });
  }

  const label = (s: string) => <span style={{ width: 76, flex: 'none', fontSize: 13, fontWeight: 600, color: '#5B6275' }}>{s}</span>;

  const fields = (
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(170px, 100%), 1fr))', gap: 12 }}>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 600 }}>
          {t('国家/地区')}
          <Select mode="multiple" allowClear maxTagCount={2} placeholder={t('全部国家')} value={q.country} onChange={(v) => set({ country: v })} options={[...countries, { value: 'unknown', label: t('未知国家') }]} showSearch optionFilterProp="label" />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 600 }}>
          {t('分类')}
          <Select allowClear placeholder={t('全部分类')} value={q.cat || undefined} onChange={(v) => set({ cat: v || '' })} options={categories} showSearch optionFilterProp="label" />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 600 }}>
          {t('订阅数')}
          <Space.Compact>
            <InputNumber placeholder={t('最少')} min={0} style={{ width: '50%' }} value={q.min} onChange={(v) => set({ min: v ?? undefined, range: '' })} />
            <InputNumber placeholder={t('不限')} min={0} style={{ width: '50%' }} value={q.max} onChange={(v) => set({ max: v ?? undefined, range: '' })} />
          </Space.Compact>
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 600 }}>
          {t('周增长率 ≥')}
          <InputNumber addonAfter="%" placeholder={t('例如 {n}', { n: 1 })} style={{ width: '100%' }} value={q.rate} onChange={(v) => set({ rate: v ?? undefined })} />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 600 }}>
          {t('近 4 周发布 ≥')}
          <InputNumber addonAfter={t('条')} min={0} precision={0} placeholder={t('例如 {n}', { n: 4 })} style={{ width: '100%' }} value={q.recent} onChange={(v) => set({ recent: v ?? undefined })} />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 600 }}>
          {t('语言')}
          <Select allowClear placeholder={t('全部语言')} value={q.lang || undefined} onChange={(v) => set({ lang: v || '' })} options={LANGUAGES.map((l) => ({ value: l.key, label: t(l.label) }))} />
        </label>
      </div>

  );
  const chips = (
    <>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        {label(t('热门国家'))}
        <Tag.CheckableTag checked={!q.country.length} onChange={() => { const n = { ...q, country: [] }; setQ(n); apply(n); }}>{t('全部')}</Tag.CheckableTag>
        {HOT_COUNTRIES.map((c) => (
          <Tag.CheckableTag key={c} checked={q.country.includes(c)} onChange={() => toggleCountry(c)}>{name(c)}</Tag.CheckableTag>
        ))}
        <Tag.CheckableTag checked={q.country.includes('unknown')} onChange={() => toggleCountry('unknown')}>{t('未知国家')}</Tag.CheckableTag>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        {label(t('订阅区间'))}
        {SUB_RANGES.map((r) => (
          <Tag.CheckableTag key={r.key || 'all'} checked={q.range === r.key && q.min === undefined && q.max === undefined} onChange={() => { const n = { ...q, range: r.key, min: undefined, max: undefined }; setQ(n); apply(n); }}>
            {t(r.label)}
          </Tag.CheckableTag>
        ))}
        <Link href="/ai" style={{ marginLeft: 8 }}>
          <Tag color="volcano">{t('AI 专题 →')}</Tag>
        </Link>
      </div>

    </>
  );
  const checks = (
    <>
        <Checkbox checked={q.hideHidden} onChange={(e) => set({ hideHidden: e.target.checked })}>{t('排除隐藏订阅数的频道')}</Checkbox>
        <Checkbox checked={q.newOnly} onChange={(e) => set({ newOnly: e.target.checked })}>{t('仅看本周新收录')}</Checkbox>
        <Checkbox checked={q.chinese} onChange={(e) => set({ chinese: e.target.checked })}>{t('仅看中文博主')}</Checkbox>
    </>
  );

  return (
    <>
      {/* 桌面端：紧凑工具栏，下拉选择立即生效；数值类条件收进「筛选条件」展开区 */}
      <section className="card filter-bar only-d" aria-label={t('筛选')}>
        <div className="fb-row">
          <Select mode="multiple" allowClear maxTagCount="responsive" placeholder={t('全部国家')} value={q.country} onChange={(v) => apply({ ...q, country: v })} options={[...countries, { value: 'unknown', label: t('未知国家') }]} showSearch optionFilterProp="label" style={{ width: 220 }} />
          <Select allowClear placeholder={t('全部分类')} value={q.cat || undefined} onChange={(v) => apply({ ...q, cat: v || '' })} options={categories} showSearch optionFilterProp="label" style={{ width: 190 }} />
          <Select
            placeholder={t('订阅区间')}
            value={q.min === undefined && q.max === undefined ? q.range || '' : undefined}
            onChange={(v) => apply({ ...q, range: v, min: undefined, max: undefined })}
            options={SUB_RANGES.map((r) => ({ value: r.key, label: t(r.label) }))}
            popupMatchSelectWidth={false}
            style={{ width: 170 }}
          />
          <Select allowClear placeholder={t('全部语言')} value={q.lang || undefined} onChange={(v) => apply({ ...q, lang: v || '' })} options={LANGUAGES.map((l) => ({ value: l.key, label: t(l.label) }))} popupMatchSelectWidth={false} style={{ width: 150 }} />
          <Badge count={advanced} size="small" color="#4F46E5">
            <Button icon={<FilterOutlined />} type={more ? 'primary' : 'default'} ghost={more} onClick={() => setMore((m) => !m)}>
              {t('筛选条件')}
            </Button>
          </Badge>
          <div className="fb-right">
            <Button type="link" size="small" onClick={save}>{t('保存筛选条件')}</Button>
            <Button size="small" onClick={reset}>{t('重置')}</Button>
          </div>
        </div>
        {more && (
          <div className="fb-more">
            {fields}
            <div className="fb-row">
              {checks}
              <Button type="primary" style={{ marginInlineStart: 'auto' }} onClick={() => apply()}>{t('应用筛选')}</Button>
            </div>
          </div>
        )}
        <div className="fb-chips">
          <span className="fb-label">{t('热门国家')}</span>
          <Tag.CheckableTag checked={!q.country.length} onChange={() => apply({ ...q, country: [] })}>{t('全部')}</Tag.CheckableTag>
          {HOT_COUNTRIES.map((c) => (
            <Tag.CheckableTag key={c} checked={q.country.includes(c)} onChange={() => toggleCountry(c)}>{name(c)}</Tag.CheckableTag>
          ))}
          <Tag.CheckableTag checked={q.country.includes('unknown')} onChange={() => toggleCountry('unknown')}>{t('未知国家')}</Tag.CheckableTag>
          <Link href="/ai" className="fb-ai">{t('AI 专题 →')}</Link>
        </div>
      </section>

      {/* 移动端：筛选按钮 + 横滑快捷国家，完整条件放进底部抽屉 */}
      <section className="only-m" aria-label={t('筛选')} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <Badge count={active} size="small" color="#4F46E5">
          <Button icon={<FilterOutlined />} onClick={() => setOpen(true)}>{t('筛选')}</Button>
        </Badge>
        <div className="h-scroll" style={{ flex: 1, minWidth: 0 }}>
          <Tag.CheckableTag checked={!q.country.length} onChange={() => { const n = { ...q, country: [] }; setQ(n); apply(n); }}>{t('全部国家')}</Tag.CheckableTag>
          {HOT_COUNTRIES.map((c) => (
            <Tag.CheckableTag key={c} checked={q.country.includes(c)} onChange={() => toggleCountry(c)}>{name(c)}</Tag.CheckableTag>
          ))}
        </div>
      </section>
      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        placement="bottom"
        height="86vh"
        title={t('筛选条件')}
        extra={<Button type="link" onClick={save}>{t('保存')}</Button>}
        styles={{ body: { padding: 16, display: 'flex', flexDirection: 'column', gap: 16 }, footer: { padding: '12px 16px calc(12px + env(safe-area-inset-bottom))' } }}
        footer={
          <div style={{ display: 'flex', gap: 10 }}>
            <Button size="large" style={{ flex: 1 }} onClick={reset}>{t('重置')}</Button>
            <Button size="large" type="primary" style={{ flex: 2 }} onClick={() => apply()}>{t('查看结果')}</Button>
          </div>
        }
      >
        {fields}
        {chips}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>{checks}</div>
      </Drawer>
    </>
  );
}
