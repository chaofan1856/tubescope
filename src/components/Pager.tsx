'use client';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Pagination } from 'antd';
import { MAX_PAGES, PAGE_SIZE } from '@/lib/constants';

/** URL 驱动的分页，最多 20 页（1,000 条） */
export default function Pager({ total, page }: { total: number; page: number }) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const capped = Math.min(total, MAX_PAGES * PAGE_SIZE);
  if (capped <= PAGE_SIZE) return null;
  return (
    <Pagination
      current={page}
      pageSize={PAGE_SIZE}
      total={capped}
      showSizeChanger={false}
      showLessItems
      responsive
      onChange={(p) => {
        const q = new URLSearchParams(sp.toString());
        if (p > 1) q.set('page', String(p));
        else q.delete('page');
        router.push(`${path}?${q.toString()}`);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }}
    />
  );
}
