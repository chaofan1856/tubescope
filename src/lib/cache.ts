// 进程内存缓存：把公开页面用到的查询结果缓存起来，避免每次访问都查数据库。
//
// 失效规则：
// 1. 每条缓存有 TTL（默认 10 分钟）。
// 2. 本进程里后台任何修改都会写操作日志（lib/audit），写日志时立即清空缓存。
// 3. 每 30 秒用一条很轻的查询检查"数据版本"（最新操作日志 id + 最近一次采集完成时间），
//    变了就清空。这样采集脚本在另一个进程跑完、或多实例部署时，其他进程最多 30 秒后也会刷新。
import { db } from './db';

type Entry = { v: unknown; exp: number };

const MAX_ENTRIES = 3000;
const store = new Map<string, Entry>();
const inflight = new Map<string, Promise<unknown>>();
// forget(key) 时递增：正在进行的旧查询结束后不会把旧数据写回缓存
const epochs = new Map<string, number>();
let generation = 0;
let version = '';
let checkedAt = 0;
let checking: Promise<void> | null = null;
const stats = { hit: 0, miss: 0, cleared: 0 };

export const MIN = 60_000;

export function invalidateAll() {
  store.clear();
  inflight.clear();
  generation += 1;
  stats.cleared += 1;
}

async function checkVersion() {
  const now = Date.now();
  if (now - checkedAt < 30_000) return;
  if (checking) return checking;
  checking = (async () => {
    try {
      const r = await db.$queryRaw<{ a: bigint | null; j: Date | null }[]>`
        SELECT (SELECT max(id) FROM "AuditLog") AS a, (SELECT max("finishedAt") FROM "CollectionJob") AS j`;
      const v = `${r[0]?.a ?? 0}:${r[0]?.j?.getTime() ?? 0}`;
      if (version && v !== version) invalidateAll();
      version = v;
    } catch {
      // 数据库暂时不可用时保留现有缓存
    } finally {
      checkedAt = Date.now();
      checking = null;
    }
  })();
  return checking;
}

/**
 * 取缓存，没有时执行 fn 并缓存结果。同一个 key 同时只会查一次库（并发请求共用同一个查询）。
 * 返回的对象被多个请求共享，调用方不要修改它。
 */
export async function cached<T>(key: string, ttlMs: number, fn: () => Promise<T>): Promise<T> {
  await checkVersion();
  const now = Date.now();
  const e = store.get(key);
  if (e && e.exp > now) {
    stats.hit += 1;
    // 移到末尾，近似 LRU
    store.delete(key);
    store.set(key, e);
    return e.v as T;
  }
  const running = inflight.get(key);
  if (running) return running as Promise<T>;
  stats.miss += 1;
  const gen = generation;
  const ep = epochs.get(key) ?? 0;
  const p = fn()
    .then((v) => {
      // 查询期间缓存被清空过（或这个 key 被 forget），结果可能是旧数据，不写入
      if (gen === generation && ep === (epochs.get(key) ?? 0)) {
        store.set(key, { v, exp: Date.now() + ttlMs });
        if (store.size > MAX_ENTRIES) store.delete(store.keys().next().value as string);
      }
      return v;
    })
    .finally(() => {
      if (inflight.get(key) === p) inflight.delete(key);
    });
  inflight.set(key, p);
  return p;
}

export function cacheStats() {
  return { ...stats, size: store.size, generation };
}

/* ---------- 带缓存的只读数据库访问 ---------- */

export const DATA_TTL = 10 * MIN;

/** 生成稳定的缓存 key：支持 BigInt、Date、Prisma.sql 片段 */
export function cacheKey(v: unknown): string {
  return JSON.stringify(v, function (_k, x) {
    if (typeof x === 'bigint') return `${x}n`;
    if (x && typeof x === 'object' && !Array.isArray(x)) {
      if ('sql' in x && 'values' in x && typeof (x as any).sql === 'string') return { $sql: (x as any).sql, v: (x as any).values };
      // 对象 key 排序，保证同样的条件得到同样的 key
      const o: Record<string, unknown> = {};
      for (const k of Object.keys(x).sort()) o[k] = (x as any)[k];
      return o;
    }
    return x;
  });
}

const READ = new Set(['findMany', 'findFirst', 'findUnique', 'count', 'groupBy', 'aggregate']);

/**
 * 和 db 用法相同，但只读查询（findMany / findFirst / findUnique / count / groupBy / aggregate / $queryRaw）
 * 结果缓存 10 分钟。只用于公开数据；和具体用户相关的数据（收藏、会话等）仍然用 db。
 * 注意：查询条件里不要放 new Date() 这类每次都不同的值，否则缓存不会命中。
 */
export const cdb = new Proxy(db, {
  get(target, prop: string) {
    const real = (target as any)[prop];
    if (prop === '$queryRaw') {
      return (strings: TemplateStringsArray, ...values: unknown[]) =>
        cached(`raw:${strings.join('?')}:${cacheKey(values)}`, DATA_TTL, () => (target as any).$queryRaw(strings, ...values));
    }
    if (!real || typeof real !== 'object' || prop.startsWith('$')) return real;
    return new Proxy(real, {
      get(model, method: string) {
        const fn = (model as any)[method];
        if (typeof fn !== 'function' || !READ.has(method)) return typeof fn === 'function' ? fn.bind(model) : fn;
        return (args?: unknown) => cached(`${prop}.${method}:${cacheKey(args ?? null)}`, DATA_TTL, () => fn.call(model, args));
      }
    });
  }
}) as typeof db;

/** 删除单个缓存（例如用户退出登录后，立即让会话缓存失效） */
export function forget(key: string) {
  store.delete(key);
  inflight.delete(key);
  if (epochs.size > 20_000) epochs.clear();
  epochs.set(key, (epochs.get(key) ?? 0) + 1);
}
