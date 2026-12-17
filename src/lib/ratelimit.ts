// 简单的固定窗口限流（进程内存）。单实例部署足够；多实例部署请换成 Redis 等共享存储。
import { headers } from 'next/headers';
import { HttpError } from './session';

const buckets = new Map<string, { n: number; reset: number }>();

function sweep(now: number) {
  if (buckets.size < 5000) return;
  for (const [k, b] of buckets) if (b.reset <= now) buckets.delete(k);
}

/** 超过次数返回 false */
export function hit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  sweep(now);
  const b = buckets.get(key);
  if (!b || b.reset <= now) {
    buckets.set(key, { n: 1, reset: now + windowMs });
    return true;
  }
  b.n += 1;
  return b.n <= limit;
}

/** 超限时直接抛 429 */
export function limit(key: string, max: number, windowMs: number, msg = '操作太频繁，请稍后再试') {
  if (!hit(key, max, windowMs)) throw new HttpError(429, msg);
}

/** 客户端 IP（仅用于限流，不落库）。部署在反向代理后面时取 x-forwarded-for 第一个 */
export function clientIp(): string {
  const h = headers();
  return (h.get('x-forwarded-for') || '').split(',')[0].trim() || h.get('x-real-ip') || 'unknown';
}
