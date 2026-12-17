// 前台中英文：以中文原文作为键，英文词典按原文查找；没有翻译时回退中文。
// 支持 {name} 变量占位。服务端用 getT()（./server），客户端用 useT()（@/components/LangProvider）。
import en from './en';

export type Lang = 'zh' | 'en';
export const LANG_COOKIE = 'ts_lang';
export const isLang = (v: unknown): v is Lang => v === 'zh' || v === 'en';

export type Vars = Record<string, string | number | null | undefined>;
export type T = ((key: string, vars?: Vars) => string) & { lang: Lang };

function fill(s: string, vars?: Vars) {
  return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] === undefined || vars[k] === null ? m : String(vars[k]))) : s;
}

export function translate(lang: Lang, key: string, vars?: Vars): string {
  return fill(lang === 'en' ? en[key] ?? key : key, vars);
}

export function makeT(lang: Lang): T {
  const t = ((key: string, vars?: Vars) => translate(lang, key, vars)) as T;
  t.lang = lang;
  return t;
}

let regionNames: Intl.DisplayNames | null = null;
/** 国家/地区名：英文界面用 ISO 代码换算英文名，中文界面用库里的中文名 */
export function countryLabel(code: string | null | undefined, zhName: string | null | undefined, lang: Lang): string {
  if (!code) return lang === 'en' ? 'Unknown' : zhName || '未知';
  if (lang === 'zh') return zhName || code;
  try {
    regionNames ??= new Intl.DisplayNames(['en'], { type: 'region' });
    return regionNames.of(code) || zhName || code;
  } catch {
    return zhName || code;
  }
}

/** 分类名：英文界面优先 nameEn */
export function categoryLabel(c: { name: string; nameEn?: string | null } | null | undefined, lang: Lang): string {
  if (!c) return '';
  return lang === 'en' ? c.nameEn || c.name : c.name;
}
