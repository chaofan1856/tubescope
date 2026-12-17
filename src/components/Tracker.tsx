'use client';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

/** 访问统计：每次路由变化发送一次页面浏览记录（不含后台页面） */
export default function Tracker() {
  const path = usePathname();
  useEffect(() => {
    if (!path || path.startsWith('/admin')) return;
    const body = JSON.stringify({ path, referrer: document.referrer || null });
    if (navigator.sendBeacon) navigator.sendBeacon('/api/track', body);
    else fetch('/api/track', { method: 'POST', body, keepalive: true }).catch(() => {});
  }, [path]);
  return null;
}
