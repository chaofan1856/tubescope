// 服务端读取当前语言：?lang= 由 middleware 写入 cookie；没有 cookie 时按浏览器语言，非中文默认英文
import { cookies, headers } from 'next/headers';
import { LANG_COOKIE, Lang, isLang, makeT } from './index';

export function getLang(): Lang {
  const c = cookies().get(LANG_COOKIE)?.value;
  if (isLang(c)) return c;
  const al = (headers().get('accept-language') || '').toLowerCase();
  return !al || al.startsWith('zh') ? 'zh' : 'en';
}

export function getT() {
  return makeT(getLang());
}
