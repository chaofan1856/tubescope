'use client';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Segmented } from 'antd';
import { useT } from './LangProvider';

/** 用 URL 参数切换的标签（AI 子类、中文博主地区等）。label 为中文原文，按当前语言翻译 */
export default function ParamTabs({ param, value, options, counts }: { param: string; value: string; options: { value: string; label: string }[]; counts: Record<string, number> }) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const t = useT();
  return (
    <div className="h-scroll">
      <Segmented
        value={value || 'all'}
        options={[{ value: 'all', label: t('全部') }, ...options.map((o) => ({ value: o.value, label: `${t(o.label)} ${counts[o.value] ?? 0}` }))]}
        onChange={(v) => {
          const q = new URLSearchParams(sp.toString());
          if (v === 'all') q.delete(param);
          else q.set(param, String(v));
          q.delete('page');
          router.push(`${path}?${q.toString()}`);
        }}
      />
    </div>
  );
}
