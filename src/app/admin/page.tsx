import { db } from '@/lib/db';
import { topPages, topReferrers, topSearches, trafficDaily, trafficSummary } from '@/lib/stats';
import { plain } from '@/lib/format';
import Dashboard from '@/components/admin/Dashboard';

export const dynamic = 'force-dynamic';

export default async function AdminHome({ searchParams }: { searchParams: { days?: string } }) {
  const days = [7, 30, 90].includes(Number(searchParams.days)) ? Number(searchParams.days) : 30;
  const [summary, daily, pages, refs, searches, totals, lastJob, emailFailed] = await Promise.all([
    trafficSummary(),
    trafficDaily(days),
    topPages(days),
    topReferrers(days),
    topSearches(days),
    Promise.all([
      db.channel.count({ where: { status: 'ACTIVE' } }),
      db.channel.count({ where: { status: 'WATCH' } }),
      db.channel.count({ where: { youtubeId: null, status: { not: 'REMOVED' } } }),
      db.user.count(),
      db.user.count({ where: { createdAt: { gt: new Date(Date.now() - 7 * 86400_000) } } }),
      db.submission.count({ where: { status: 'PENDING' } })
    ]),
    db.collectionJob.findFirst({ orderBy: { startedAt: 'desc' } }),
    db.emailLog.count({ where: { status: { in: ['failed', 'bounced', 'complained'] }, createdAt: { gt: new Date(Date.now() - 7 * 86400_000) } } })
  ]);
  const [active, watch, noId, users, newUsers, pending] = totals;
  return (
    <Dashboard
      days={days}
      summary={summary}
      daily={daily}
      pages={pages}
      refs={refs}
      searches={searches}
      counts={{ active, watch, noId, users, newUsers, pending, emailFailed }}
      lastJob={plain(lastJob)}
    />
  );
}
