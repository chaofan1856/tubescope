// 简单的固定窗口限流（进程内存）。单实例部署足够；多实例部署请换成 Redis 等共享存储。
import { headers } from 'next/headers';
import { HttpError } from './session';
import { ipFromHeaders } from './ip';

const buckets = new Map<string, { n: number; reset: number }>();

let lastSweep = 0;
// 每 30 秒最多清理一次过期计数；数量超过上限时清空最旧的一半，防止内存无限增长
function sweep(now: number) {
  if (buckets.size < 5000 || now - lastSweep < 30_000) return;
  lastSweep = now;
  for (const [k, b] of buckets) if (b.reset <= now) buckets.delete(k);
  if (buckets.size > 50_000) {
    let drop = buckets.size / 2;
    for (const k of buckets.keys()) {
      if (drop-- <= 0) break;
      buckets.delete(k);
    }
  }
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

/** 只读取当前计数，不增加（窗口已过期时为 0） */
export function peek(key: string): number {
  const b = buckets.get(key);
  return b && b.reset > Date.now() ? b.n : 0;
}

/** 超限时直接抛 429 */
export function limit(key: string, max: number, windowMs: number, msg = '操作太频繁，请稍后再试') {
  if (!hit(key, max, windowMs)) throw new HttpError(429, msg);
}

/** 客户端 IP（仅用于限流，不落库）。取法见 lib/ip.ts */
export function clientIp(): string {
  return ipFromHeaders(headers());
}
