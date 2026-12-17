import type { Metadata, Viewport } from 'next';
import { AntdRegistry } from '@ant-design/nextjs-registry';
import { getSeo } from '@/lib/settings';
import Tracker from '@/components/Tracker';
import { getLang } from '@/lib/i18n/server';
import './globals.css';

export async function generateMetadata(): Promise<Metadata> {
  const seo = await getSeo().catch(() => null);
  const siteUrl = seo?.siteUrl || process.env.SITE_URL || 'http://localhost:3000';
  return {
    metadataBase: new URL(siteUrl),
    title: seo?.siteName || 'TubeScope',
    description: seo?.defaultDescription,
    icons: { icon: '/favicon.svg', apple: '/favicon.svg' },
    appleWebApp: { capable: true, title: seo?.siteName || 'TubeScope', statusBarStyle: 'default' },
    formatDetection: { telephone: false },
    verification: {
      google: seo?.googleVerification || undefined,
      other: seo?.bingVerification ? { 'msvalidate.01': seo.bingVerification } : undefined
    }
  };
}

// 移动端视口：适配刘海屏安全区，禁止横向缩放错位
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover',
  themeColor: '#2438E8'
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang={getLang() === 'en' ? 'en' : 'zh-CN'}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Noto+Sans+SC:wght@400;500;700;900&display=swap" />
      </head>
      <body>
        <AntdRegistry>{children}</AntdRegistry>
        <Tracker />
      </body>
    </html>
  );
}
