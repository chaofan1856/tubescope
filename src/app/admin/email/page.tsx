import { db } from '@/lib/db';
import { plain } from '@/lib/format';
import { EMAIL_TEMPLATE_DEFAULTS } from '@/lib/email';
import EmailAdmin from '@/components/admin/EmailAdmin';

export const dynamic = 'force-dynamic';

export default async function Page() {
  const [rows, logs] = await Promise.all([db.emailTemplate.findMany(), db.emailLog.findMany({ orderBy: { createdAt: 'desc' }, take: 100 })]);
  const map = Object.fromEntries(rows.map((r) => [r.key, r]));
  const templates = EMAIL_TEMPLATE_DEFAULTS.map((d) => map[d.key] || { ...d, enabled: true });
  return <EmailAdmin templates={plain(templates)} logs={plain(logs)} />;
}
