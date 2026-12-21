'use client';
import { createContext, useContext, useMemo } from 'react';
import { Dict, Lang, makeT, registerDict } from '@/lib/i18n';

const Ctx = createContext<Lang>('zh');

/** dict：服务端传来的当前语言词典（已合并英文兜底），浏览器只加载这一种语言 */
export function LangProvider({ lang, dict, children }: { lang: Lang; dict?: Dict; children: React.ReactNode }) {
  // 渲染前同步注册，保证子组件第一次渲染就能翻译（服务端渲染时全部词典已注册，这里重复注册无副作用）
  if (dict) registerDict(lang, dict);
  return <Ctx.Provider value={lang}>{children}</Ctx.Provider>;
}

export function useLang(): Lang {
  return useContext(Ctx);
}

/** 客户端组件里取翻译函数：const t = useT(); t('排行榜') */
export function useT() {
  const lang = useLang();
  return useMemo(() => makeT(lang), [lang]);
}
