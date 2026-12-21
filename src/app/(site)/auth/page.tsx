import { redirect } from 'next/navigation';
import { getSession } from '@/lib/session';
import AuthForm from '@/components/AuthForm';
import { safeNext } from '@/lib/safe';
import { getT } from '@/lib/i18n/server';

export async function generateMetadata() {
  const t = getT();
  return { title: t('登录 / 注册'), robots: { index: false } };
}

export default async function AuthPage({ searchParams }: { searchParams: { tab?: string; next?: string } }) {
  const s = await getSession();
  const next = safeNext(searchParams.next);
  if (s) redirect(next);
  return (
    <main className="wrap" style={{ display: 'grid', placeItems: 'center', paddingTop: 48, paddingBottom: 24 }}>
      <AuthForm key={searchParams.tab === 'register' ? 'register' : 'login'} initialTab={searchParams.tab === 'register' ? 'register' : 'login'} next={next} />
    </main>
  );
}
