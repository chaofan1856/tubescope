'use client';
import { createContext, useContext, useMemo } from 'react';
import { Lang, makeT } from '@/lib/i18n';

const Ctx = createContext<Lang>('zh');

export function LangProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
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
