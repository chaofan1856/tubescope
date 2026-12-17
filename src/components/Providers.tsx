'use client';
import { App, ConfigProvider } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import enUS from 'antd/locale/en_US';
import dayjs from 'dayjs';
import 'dayjs/locale/zh-cn';
import { adminTheme, siteTheme } from '@/theme';
import { LangProvider } from './LangProvider';
import type { Lang } from '@/lib/i18n';

export default function Providers({ children, admin = false, lang = 'zh' }: { children: React.ReactNode; admin?: boolean; lang?: Lang }) {
  dayjs.locale(lang === 'en' ? 'en' : 'zh-cn');
  return (
    <ConfigProvider locale={lang === 'en' ? enUS : zhCN} theme={admin ? adminTheme : siteTheme}>
      <LangProvider lang={lang}>
        <App>{children}</App>
      </LangProvider>
    </ConfigProvider>
  );
}
