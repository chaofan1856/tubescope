import { redirect } from 'next/navigation';
import Providers from '@/components/Providers';
import AdminShell from '@/components/admin/AdminShell';
import { getSession } from '@/lib/session';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'TubeScope 管理后台', robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const s = await getSession();
  if (!s || s.role !== 'ADMIN') redirect('/auth?next=/admin');
  const pending = await db.submission.count({ where: { status: 'PENDING' } });
  return (
    <Providers admin>
      <AdminShell email={s.email} pending={pending}>
        {children}
      </AdminShell>
    </Providers>
  );
}
