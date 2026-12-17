import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { getSession } from '@/lib/session';
import { plain } from '@/lib/format';
import { listSelect, trendsFor } from '@/lib/rank';
import AccountView from '@/components/AccountView';
import { getT } from '@/lib/i18n/server';

export const dynamic = 'force-dynamic';
export async function generateMetadata() {
  const t = getT();
  return { title: t('个人中心'), robots: { index: false } };
}

export default async function AccountPage() {
  const s = await getSession();
  if (!s) redirect('/auth?next=/account');
  const user = await db.user.findUnique({ where: { id: s.uid } });
  if (!user) redirect('/auth');
  const [favs, filters, subs] = await Promise.all([
    db.favorite.findMany({ where: { userId: s.uid }, orderBy: { createdAt: 'desc' }, include: { channel: { select: listSelect } } }),
    db.savedFilter.findMany({ where: { userId: s.uid }, orderBy: { createdAt: 'desc' } }),
    db.submission.findMany({ where: { userId: s.uid }, orderBy: { createdAt: 'desc' }, take: 50 })
  ]);
  const trends = await trendsFor(favs.map((f) => f.channelId));
  return (
    <main className="wrap" style={{ paddingTop: 32 }}>
      <AccountView
        user={{ email: user.email, name: user.name, plan: user.plan, createdAt: user.createdAt.toISOString(), weeklyDigest: user.weeklyDigest, alertThreshold: user.alertThreshold, alertFilters: user.alertFilters, marketing: user.marketing }}
        favorites={plain(favs.map((f) => ({ ...f.channel, trend: trends[f.channelId] || [] })))}
        filters={plain(filters)}
        submissions={plain(subs)}
      />
    </main>
  );
}
