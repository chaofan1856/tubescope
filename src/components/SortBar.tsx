'use client';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Button, Segmented, Tooltip } from 'antd';
import { DownloadOutlined } from '@ant-design/icons';
import { SORTS } from '@/lib/constants';
import { useT } from './LangProvider';

export default function SortBar({ sort, exportable = true }: { sort: string; exportable?: boolean }) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const t = useT();
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12, maxWidth: '100%', minWidth: 0 }}>
      <span className="mute only-d" style={{ fontSize: 13 }}>{t('排序')}</span>
      <Segmented
        value={sort}
        options={SORTS.map((s) => ({ value: s.key, label: t(s.label) }))}
        onChange={(v) => {
          const q = new URLSearchParams(sp.toString());
          if (v === 'subs') q.delete('sort');
          else q.set('sort', String(v));
          q.delete('page');
          router.push(`${path}?${q.toString()}`);
        }}
      />
      {exportable && (
        <Tooltip title={t('会员功能：导出当前筛选结果（最多 1,000 条）')}>
          <span className="only-d">
          <Button icon={<DownloadOutlined />} href={`/api/export?${sp.toString()}`}>
            {t('导出 CSV')}
          </Button>
          </span>
        </Tooltip>
      )}
    </div>
  );
}
