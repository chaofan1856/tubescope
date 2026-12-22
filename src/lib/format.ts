import { localeOf, type Lang } from './i18n';

type Num = bigint | number | null | undefined;
const compact = new Map<Lang, Intl.NumberFormat>();

/** 订阅数、播放量缩写。中文：5.30 亿、9,820 万、5.1 万；英文：530M、98.2M、51K；其他语言用该语言的习惯缩写（Intl compact） */
export function fmtCount(n: Num, lang: Lang = 'zh'): string {
  if (n === null || n === undefined) return '—';
  const v = Number(n);
  if (!Number.isFinite(v)) return '—';
  const abs = Math.abs(v);
  if (lang === 'en') {
    const short = (x: number, unit: string) => `${x >= 100 ? Math.round(x) : x.toFixed(x >= 10 ? 1 : 2).replace(/\.?0+$/, '')}${unit}`;
    // 阈值按四舍五入后的结果判断，避免出现 1000K、1000M
    if (abs >= 999_500_000) return short(v / 1e9, 'B');
    if (abs >= 999_500) return short(v / 1e6, 'M');
    if (abs >= 1e4) return short(v / 1e3, 'K');
    return v.toLocaleString('en-US');
  }
  if (lang !== 'zh') {
    if (abs < 1e4) return v.toLocaleString(localeOf(lang));
    let f = compact.get(lang);
    if (!f) compact.set(lang, (f = new Intl.NumberFormat(localeOf(lang), { notation: 'compact', maximumSignificantDigits: 3 })));
    return f.format(v);
  }
  // 99,995,000 以上按亿显示，避免出现「10,000 万」
  if (abs >= 9_999_500_000) return `${Math.round(v / 1e8).toLocaleString('zh-CN')} 亿`;
  if (abs >= 99_995_000) return `${(v / 1e8).toFixed(2)} 亿`;
  if (abs >= 1e6) return `${Math.round(v / 1e4).toLocaleString('zh-CN')} 万`;
  if (abs >= 1e4) return `${(v / 1e4).toFixed(1).replace(/\.0$/, '')} 万`;
  return v.toLocaleString('zh-CN');
}

export function fmtGrowth(n: Num, lang: Lang = 'zh'): string {
  if (n === null || n === undefined) return '—';
  const v = Number(n);
  if (v === 0) return '0';
  return (v > 0 ? '+' : '−') + fmtCount(Math.abs(v), lang);
}

export function fmtPct(r: number | null | undefined, digits = 2): string {
  if (r === null || r === undefined) return '—';
  return `${r >= 0 ? '+' : ''}${(r * 100).toFixed(digits)}%`;
}

export function toNum(n: Num): number | null {
  return n === null || n === undefined ? null : Number(n);
}

export type Plain<T> = T extends bigint ? number : T extends Date ? string : T extends (infer U)[] ? Plain<U>[] : T extends object ? { [K in keyof T]: Plain<T[K]> } : T;

/** 把 BigInt 转成 number、Date 转成字符串，方便传给客户端组件 */
export function plain<T>(v: T): Plain<T> {
  return JSON.parse(JSON.stringify(v, (_k, x) => (typeof x === 'bigint' ? Number(x) : x)));
}

export function fmtDate(d: Date | string | null | undefined): string {
  if (!d) return '—';
  // 固定按北京时间（UTC+8）格式化，服务端（UTC）与浏览器渲染结果一致，避免水合不一致
  const t = (typeof d === 'string' ? new Date(d) : d).getTime();
  if (Number.isNaN(t)) return '—';
  const x = new Date(t + 8 * 3600_000);
  return `${x.getUTCFullYear()}-${String(x.getUTCMonth() + 1).padStart(2, '0')}-${String(x.getUTCDate()).padStart(2, '0')}`;
}
