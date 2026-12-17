export const dynamic = 'force-dynamic';
import { Resend } from 'resend';
import { api, HttpError, requireAdmin } from '@/lib/session';
import { getResendConfig } from '@/lib/settings';

// 读取 Resend 账户下的发信域名及需要添加的 DNS 记录（需要 Full access 的 API Key）
export const GET = api(async () => {
  await requireAdmin();
  const cfg = await getResendConfig();
  if (!cfg.apiKey) throw new HttpError(400, '请先填写 Resend API Key');
  const resend = new Resend(cfg.apiKey);
  const list = await resend.domains.list();
  if (list.error) throw new HttpError(502, `Resend：${list.error.message}（发送专用的 API Key 无法读取域名，可忽略）`);
  const domains = (list.data as any)?.data || [];
  const detailed = await Promise.all(
    domains.map(async (d: any) => {
      const g = await resend.domains.get(d.id);
      return { id: d.id, name: d.name, status: d.status, region: d.region, records: (g.data as any)?.records || [] };
    })
  );
  return { domains: detailed };
});
