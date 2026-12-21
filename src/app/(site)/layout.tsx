import Providers from '@/components/Providers';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import MobileTabBar from '@/components/MobileTabBar';
import { getSession } from '@/lib/session';
import { getLang } from '@/lib/i18n/server';
import { clientDict } from '@/lib/i18n/all';
import AdSpot from '@/components/Ad';

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const s = await getSession();
  const lang = getLang();
  return (
    <Providers lang={lang} dict={clientDict(lang)}>
      <SiteHeader user={s ? { email: s.email, role: s.role, name: s.name } : null} />
      <AdSpot slot="nav_bar" lang={lang} />
      {children}
      <SiteFooter />
      <MobileTabBar loggedIn={!!s} />
    </Providers>
  );
}
