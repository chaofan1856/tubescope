import { db } from '@/lib/db';
import { plain } from '@/lib/format';
import SubmissionsAdmin from '@/components/admin/SubmissionsAdmin';

export const dynamic = 'force-dynamic';

export default async function Page({ searchParams }: { searchParams: { status?: string } }) {
  const status = ['PENDING', 'APPROVED', 'REJECTED'].includes(searchParams.status || '') ? searchParams.status! : 'PENDING';
  const [rows, counts] = await Promise.all([
    db.submission.findMany({ where: { status: status as any }, orderBy: { createdAt: status === 'PENDING' ? 'asc' : 'desc' }, take: 200, include: { user: { select: { email: true } } } }),
    db.submission.groupBy({ by: ['status'], _count: true })
  ]);
  const ids = rows.map((r) => r.channelId).filter(Boolean) as string[];
  const channels = await db.channel.findMany({ where: { id: { in: ids } }, select: { id: true, title: true, countryCode: true, categoryId: true, isAi: true, aiSubcategory: true, category: { select: { name: true } } } });
  const map = Object.fromEntries(channels.map((c) => [c.id, c]));
  return (
    <SubmissionsAdmin
      status={status}
      counts={Object.fromEntries(counts.map((c) => [c.status, c._count]))}
      rows={plain(rows.map((r) => ({ ...r, channel: r.channelId ? map[r.channelId] || null : null })))}
    />
  );
}
