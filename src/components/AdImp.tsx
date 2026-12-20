'use client';
import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

// 同一页面里多个广告的曝光合并成一次上报
let queue = new Set<string>();
let timer: ReturnType<typeof setTimeout> | null = null;
function flush() {
  timer = null;
  if (!queue.size) return;
  const body = JSON.stringify({ ids: Array.from(queue) });
  queue = new Set();
  if (navigator.sendBeacon) navigator.sendBeacon('/api/ad/imp', body);
  else fetch('/api/ad/imp', { method: 'POST', body, keepalive: true }).catch(() => {});
}

/** 广告有一半进入可视区域时记一次曝光；切换页面后重新计 */
export default function AdImp({ id }: { id: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const path = usePathname();
  useEffect(() => {
    const el = ref.current?.parentElement;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (es) => {
        if (es.some((e) => e.isIntersecting)) {
          io.disconnect();
          queue.add(id);
          if (!timer) timer = setTimeout(flush, 800);
        }
      },
      { threshold: 0.5 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [id, path]);
  return <span ref={ref} hidden />;
}
