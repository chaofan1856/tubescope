// 前台多语言：以中文原文作为键，各语言词典按原文查找。
// 查找顺序：当前语言 → 英文 → 中文原文。支持 {name} 变量占位。
// 以 @ 开头的是「伪键」（拼接片段、SEO 模板），中文也有对应词条（见 ./zh）。
//
// 词典不在这里直接引入，避免把 10 种语言全部打进浏览器的包里：
// - 服务端：./server 引入 ./all，注册全部词典；
// - 浏览器：服务端把当前语言的词典（已合并英文兜底）传给 LangProvider，由它注册。
// 服务端用 getT()（./server），客户端用 useT()（@/components/LangProvider）。

export const LANGS = [
  { code: 'zh', name: '中文', locale: 'zh-CN', og: 'zh_CN', dir: 'ltr' },
  { code: 'en', name: 'English', locale: 'en-US', og: 'en_US', dir: 'ltr' },
  { code: 'hi', name: 'हिन्दी', locale: 'hi-IN', og: 'hi_IN', dir: 'ltr' },
  { code: 'es', name: 'Español', locale: 'es-ES', og: 'es_ES', dir: 'ltr' },
  { code: 'ar', name: 'العربية', locale: 'ar', og: 'ar_AR', dir: 'rtl' },
  { code: 'fr', name: 'Français', locale: 'fr-FR', og: 'fr_FR', dir: 'ltr' },
  { code: 'bn', name: 'বাংলা', locale: 'bn-BD', og: 'bn_BD', dir: 'ltr' },
  { code: 'pt', name: 'Português', locale: 'pt-BR', og: 'pt_BR', dir: 'ltr' },
  { code: 'ru', name: 'Русский', locale: 'ru-RU', og: 'ru_RU', dir: 'ltr' },
  { code: 'id', name: 'Bahasa Indonesia', locale: 'id-ID', og: 'id_ID', dir: 'ltr' }
] as const;

export type Lang = (typeof LANGS)[number]['code'];
export const LANG_CODES = LANGS.map((l) => l.code) as Lang[];
export const LANG_COOKIE = 'ts_lang';
export const isLang = (v: unknown): v is Lang => typeof v === 'string' && (LANG_CODES as string[]).includes(v);
export const langInfo = (lang: Lang) => LANGS.find((l) => l.code === lang) || LANGS[0];

/** 数字、日期格式化用的区域设置。统一用西方数字（0-9），和图表、表格保持一致 */
export function localeOf(lang: Lang): string {
  const l = langInfo(lang).locale;
  return lang === 'zh' || lang === 'en' ? l : `${l}-u-nu-latn`;
}

export type Dict = Record<string, string>;
export type Vars = Record<string, string | number | null | undefined>;
export type T = ((key: string, vars?: Vars) => string) & { lang: Lang };

const DICTS: Partial<Record<Lang, Dict>> = {};

/** 注册词典（服务端注册全部；浏览器只注册当前语言） */
export function registerDict(lang: Lang, d: Dict) {
  DICTS[lang] = d;
}

/** 某种语言是否有这个词条（不含英文兜底） */
export function hasEntry(lang: Lang, key: string) {
  return DICTS[lang]?.[key] !== undefined;
}

function fill(s: string, vars?: Vars) {
  return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] === undefined || vars[k] === null ? m : String(vars[k]))) : s;
}

export function translate(lang: Lang, key: string, vars?: Vars): string {
  const v = DICTS[lang]?.[key] ?? (lang === 'zh' ? undefined : DICTS.en?.[key]) ?? key;
  return fill(v, vars);
}

export function makeT(lang: Lang): T {
  const t = ((key: string, vars?: Vars) => translate(lang, key, vars)) as T;
  t.lang = lang;
  return t;
}

/** 去掉占位符为空时留下的多余空格（如「Top  Gaming YouTube Channels」） */
export const tidy = (s: string) => s.replace(/\s{2,}/g, ' ').trim();

const regionNames = new Map<Lang, Intl.DisplayNames>();
/** 国家/地区名：中文界面用库里的中文名，其他语言按 ISO 代码换算成当地语言的国名 */
export function countryLabel(code: string | null | undefined, zhName: string | null | undefined, lang: Lang): string {
  if (!code) return lang === 'zh' ? zhName || '未知' : translate(lang, '未知');
  if (lang === 'zh') return zhName || code;
  try {
    let dn = regionNames.get(lang);
    if (!dn) regionNames.set(lang, (dn = new Intl.DisplayNames([langInfo(lang).locale, 'en'], { type: 'region' })));
    return dn.of(code) || zhName || code;
  } catch {
    return zhName || code;
  }
}

/** 分类名：中文用 name；其他语言优先用词典里的翻译，没有则用英文名 nameEn */
export function categoryLabel(c: { name: string; nameEn?: string | null } | null | undefined, lang: Lang): string {
  if (!c) return '';
  if (lang === 'zh') return c.name;
  if (lang !== 'en' && hasEntry(lang, c.name)) return translate(lang, c.name);
  return c.nameEn || (hasEntry('en', c.name) ? translate('en', c.name) : c.name);
}
