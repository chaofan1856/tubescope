// 服务端注册全部语言的词典（只在服务端引入，见 ./server）
import { Dict, Lang, registerDict } from './index';
import en from './en';
import zh from './zh';
import hi from './locales/hi.json';
import es from './locales/es.json';
import ar from './locales/ar.json';
import fr from './locales/fr.json';
import bn from './locales/bn.json';
import pt from './locales/pt.json';
import ru from './locales/ru.json';
import id from './locales/id.json';

export const ALL_DICTS: Record<Lang, Dict> = { zh, en, hi, es, ar, fr, bn, pt, ru, id } as Record<Lang, Dict>;
for (const [lang, d] of Object.entries(ALL_DICTS)) registerDict(lang as Lang, d);

/** 传给浏览器的词典：当前语言 + 英文兜底（中文只需要伪键） */
export function clientDict(lang: Lang): Dict {
  if (lang === 'zh') return zh;
  if (lang === 'en') return en;
  return { ...en, ...ALL_DICTS[lang] };
}
