'use client';
import { App, ConfigProvider } from 'antd';
import type { Locale } from 'antd/es/locale';
import zhCN from 'antd/locale/zh_CN';
import enUS from 'antd/locale/en_US';
import hiIN from 'antd/locale/hi_IN';
import esES from 'antd/locale/es_ES';
import arEG from 'antd/locale/ar_EG';
import frFR from 'antd/locale/fr_FR';
import bnBD from 'antd/locale/bn_BD';
import ptBR from 'antd/locale/pt_BR';
import ruRU from 'antd/locale/ru_RU';
import idID from 'antd/locale/id_ID';
import dayjs from 'dayjs';
import 'dayjs/locale/zh-cn';
import 'dayjs/locale/hi';
import 'dayjs/locale/es';
import 'dayjs/locale/ar';
import 'dayjs/locale/fr';
import 'dayjs/locale/bn';
import 'dayjs/locale/pt-br';
import 'dayjs/locale/ru';
import 'dayjs/locale/id';
import { adminTheme, siteTheme } from '@/theme';
import { LangProvider } from './LangProvider';
import { langInfo, type Dict, type Lang } from '@/lib/i18n';

const ANTD: Record<Lang, Locale> = { zh: zhCN, en: enUS, hi: hiIN, es: esES, ar: arEG, fr: frFR, bn: bnBD, pt: ptBR, ru: ruRU, id: idID };
const DAYJS: Record<Lang, string> = { zh: 'zh-cn', en: 'en', hi: 'hi', es: 'es', ar: 'ar', fr: 'fr', bn: 'bn', pt: 'pt-br', ru: 'ru', id: 'id' };

export default function Providers({ children, admin = false, lang = 'zh', dict }: { children: React.ReactNode; admin?: boolean; lang?: Lang; dict?: Dict }) {
  dayjs.locale(DAYJS[lang] || 'en');
  return (
    <ConfigProvider locale={ANTD[lang] || enUS} theme={admin ? adminTheme : siteTheme} direction={langInfo(lang).dir === 'rtl' ? 'rtl' : 'ltr'}>
      <LangProvider lang={lang} dict={dict}>
        <App>{children}</App>
      </LangProvider>
    </ConfigProvider>
  );
}
