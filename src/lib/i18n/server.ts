// 服务端读取当前语言：?hl= 由 middleware 写入 cookie；没有 cookie 时按浏览器语言（Accept-Language）
import { cookies, headers } from 'next/headers';
import './all';
import { LANG_COOKIE, LANG_CODES, Lang, isLang, makeT } from './index';

export function getLang(): Lang {
  const c = cookies().get(LANG_COOKIE)?.value;
  if (isLang(c)) return c;
  return langFromAcceptLanguage(headers().get('accept-language'));
}

/** 按浏览器语言偏好挑第一个支持的语言；没有偏好（如搜索引擎爬虫）时为中文，有偏好但都不支持时为英文 */
export function langFromAcceptLanguage(al: string | null): Lang {
  const prefs = (al || '')
    .split(',')
    .map((part) => {
      const [tag, ...params] = part.split(';').map((x) => x.trim());
      const qp = params.find((x) => /^q=/i.test(x));
      const q = qp ? Number(qp.slice(2)) : 1;
      return { lang: (tag || '').toLowerCase().split('-')[0], q: Number.isFinite(q) ? q : 0 };
    })
    .filter((p) => p.lang && p.lang !== '*' && p.q > 0)
    .sort((a, b) => b.q - a.q);
  if (!prefs.length) return 'zh';
  for (const p of prefs) if ((LANG_CODES as string[]).includes(p.lang)) return p.lang as Lang;
  return 'en';
}

export function getT() {
  return makeT(getLang());
}
