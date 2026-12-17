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
    // 打开/点击不覆盖投递失败类状态
    const log = await db.emailLog.findUnique({ where: { resendId: id } });
    if (log && !(['opened', 'clicked'].includes(status) && ['bounced', 'complained'].includes(log.status))) {
      await db.emailLog.update({ where: { id: log.id }, data: { status } });
    }
  }
  await db.setting.upsert({ where: { key: 'resend_webhook_last' }, create: { key: 'resend_webhook_last', value: { at: new Date().toISOString(), type: evt?.type } }, update: { value: { at: new Date().toISOString(), type: evt?.type } } });
  return Response.json({ ok: true });
}
