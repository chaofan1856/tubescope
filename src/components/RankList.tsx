'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from 'antd';
import RankTable, { MoveScope, RankRow } from './RankTable';
import { MAX_ROWS } from '@/lib/constants';
import { useT } from './LangProvider';
import { localeOf } from '@/lib/i18n';

/**
 * 排行列表：服务端先渲染前 100 条，滚动到底部附近时每次再加载 100 条，最多 1,000 条。
 * 筛选或排序变化时，页面用 key={query} 让本组件重新挂载。
 */
export default function RankList({
  initial,
  total,
  query,
  favorites = [],
  loggedIn = false,
  mode = 'full',
  move
}: {
  initial: RankRow[];
  total: number;
  query: string; // 与 /rank 相同的筛选参数（含 ai=1、chinese=1 等）
  favorites?: string[];
  loggedIn?: boolean;
  mode?: 'full' | 'ai';
  move?: MoveScope; // 显示名次变化的范围，见 lib/rank 的 moveScope
}) {
  const t = useT();
  const loc = localeOf(t.lang);
  const cap = Math.min(total, MAX_ROWS);
  const [rows, setRows] = useState(initial);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [ended, setEnded] = useState(false);
  const busy = useRef(false);
  const sentinel = useRef<HTMLDivElement>(null);
  const more = !ended && rows.length < cap;

  const load = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setLoading(true);
    setFailed(false);
    try {
      const offset = rows.length;
      const r = await fetch(`/api/rank/rows?${query}${query ? '&' : ''}offset=${offset}`, { headers: { 'x-ts-list': '1' } });
      if (!r.ok) throw new Error(String(r.status));
      const j: { rows: RankRow[] } = await r.json();
      // 一批全是重复（例如周更后排序变了）时也结束，否则会一直请求同一个 offset
      const seen = new Set(rows.map((x) => x.id));
      const fresh = j.rows.filter((x) => !seen.has(x.id));
      if (!fresh.length) setEnded(true);
      setRows((prev) => {
        const have = new Set(prev.map((x) => x.id));
        return [...prev, ...fresh.filter((x) => !have.has(x.id))].slice(0, MAX_ROWS);
      });
    } catch {
      setFailed(true);
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }, [query, rows]);

  // 每次条数变化都重新观察：哨兵仍在视口附近时会立即再触发一次，直到填满或到上限
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !more || failed || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver((es) => es[0]?.isIntersecting && load(), { rootMargin: '900px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [more, failed, load]);

  return (
    <>
      <RankTable rows={rows} favorites={favorites} loggedIn={loggedIn} mode={mode} move={move} />
      <div ref={sentinel} className="list-foot">
        <span className="mute">{t('已显示 {a} / {b}', { a: rows.length.toLocaleString(loc), b: cap.toLocaleString(loc) })}</span>
        {more ? (
          <Button loading={loading} onClick={load}>
            {failed ? t('加载失败，点击重试') : t('加载更多')}
          </Button>
        ) : total > MAX_ROWS ? (
          <span className="mute">{t('列表一次最多显示 1,000 个，缩小筛选范围可以看到更多频道')}</span>
        ) : null}
      </div>
    </>
  );
}
