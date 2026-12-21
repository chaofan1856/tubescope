export const dynamic = 'force-dynamic';
import { Webhook } from 'svix';
import { db } from '@/lib/db';
import { getResendConfig } from '@/lib/settings';

const MAP: Record<string, string> = {
  'email.sent': 'sent',
  'email.delivered': 'delivered',
  'email.delivery_delayed': 'delayed',
  'email.bounced': 'bounced',
  'email.complained': 'complained',
  'email.opened': 'opened',
  'email.clicked': 'clicked'
};

const RANK: Record<string, number> = { queued: 0, dev_logged: 0, sent: 1, delayed: 2, delivered: 3, opened: 4, clicked: 5, failed: 6, bounced: 7, complained: 8 };

// Resend 投递状态回调：在 Resend 后台 Webhooks 里填 https://你的域名/api/webhooks/resend
export async function POST(req: Request) {
  const cfg = await getResendConfig();
  const raw = await req.text();
  if (!cfg.webhookSecret) return Response.json({ error: 'webhook secret not configured' }, { status: 400 });
  let evt: any;
  try {
    evt = new Webhook(cfg.webhookSecret).verify(raw, {
      'svix-id': req.headers.get('svix-id') || '',
      'svix-timestamp': req.headers.get('svix-timestamp') || '',
      'svix-signature': req.headers.get('svix-signature') || ''
    });
  } catch {
    return Response.json({ error: 'invalid signature' }, { status: 401 });
  }
  const status = MAP[evt?.type];
  const id = evt?.data?.email_id;
  if (status && id) {
    // 回调可能乱序到达：状态只能往前走（例如晚到的 sent 不能覆盖 delivered，退信后不再改回已送达）
    const log = await db.emailLog.findUnique({ where: { resendId: id } });
    if (log && (RANK[status] ?? 0) > (RANK[log.status] ?? 0)) {
      await db.emailLog.update({ where: { id: log.id }, data: { status } });
    }
  }
  await db.setting.upsert({ where: { key: 'resend_webhook_last' }, create: { key: 'resend_webhook_last', value: { at: new Date().toISOString(), type: evt?.type } }, update: { value: { at: new Date().toISOString(), type: evt?.type } } });
  return Response.json({ ok: true });
}
