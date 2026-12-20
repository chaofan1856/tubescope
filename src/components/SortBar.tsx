'use client';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Button, Segmented, Tooltip } from 'antd';
import { DownloadOutlined } from '@ant-design/icons';
import { SORTS } from '@/lib/constants';
import { useT } from './LangProvider';

/** 排序切换 + 导出 CSV（免费，需登录）。exportQuery 是当前列表的筛选参数（含 ai=1 等页面固定条件） */
export default function SortBar({ sort, exportQuery, loggedIn = false }: { sort: string; exportQuery?: string; loggedIn?: boolean }) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const t = useT();
  const next = `${path}${sp.toString() ? `?${sp.toString()}` : ''}`;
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
      {exportQuery !== undefined && (
        <Tooltip title={loggedIn ? t('导出当前列表（最多 1,000 条）') : t('登录后可免费导出当前列表（最多 1,000 条）')}>
          <span className="only-d">
            <Button icon={<DownloadOutlined />} href={loggedIn ? `/api/export?${exportQuery}` : `/auth?next=${encodeURIComponent(next)}`}>
              {t('导出 CSV')}
            </Button>
          </span>
        </Tooltip>
      )}
    </div>
  );
}
