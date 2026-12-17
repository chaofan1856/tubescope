export const dynamic = 'force-dynamic';
import { z } from 'zod';
import { db } from '@/lib/db';
import { api, requireAdmin } from '@/lib/session';
import { encrypt, mask } from '@/lib/crypto';
import { getResendConfig, getSeo, getSetting, RESEND_DEFAULT, ResendStored, setSetting } from '@/lib/settings';
import { audit } from '@/lib/audit';

export const GET = api(async () => {
  await requireAdmin();
  const cfg = await getResendConfig();
  const seo = await getSeo();
  const last = await db.setting.findUnique({ where: { key: 'resend_webhook_last' } });
  const stats = await db.emailLog.groupBy({ by: ['status'], where: { createdAt: { gt: new Date(Date.now() - 30 * 86400_000) } }, _count: true });
  return {
    apiKeyMasked: mask(cfg.apiKey),
    apiKeySource: cfg.apiKeySource,
    webhookSecretMasked: mask(cfg.webhookSecret),
    fromName: cfg.fromName,
    fromEmail: cfg.fromEmail,
    replyTo: cfg.replyTo,
    unsubscribeLink: cfg.unsubscribeLink,
    webhookUrl: `${seo.siteUrl.replace(/\/$/, '')}/api/webhooks/resend`,
    webhookLast: last?.value ?? null,
    stats: Object.fromEntries(stats.map((s) => [s.status, s._count]))
  };
});

const Body = z.object({
  apiKey: z.string().max(200).optional(), // 留空表示不修改；传 "-" 表示清除
  webhookSecret: z.string().max(200).optional(),
  fromName: z.string().max(60),
  fromEmail: z.string().email('发件邮箱格式不正确').or(z.literal('')),
  replyTo: z.string().email('回复邮箱格式不正确').or(z.literal('')),
  unsubscribeLink: z.boolean()
});

export const PUT = api(async (req: Request) => {
  const s = await requireAdmin();
  const b = Body.parse(await req.json());
  const cur = await getSetting<ResendStored>('resend', RESEND_DEFAULT);
  const next: ResendStored = { ...cur, fromName: b.fromName, fromEmail: b.fromEmail, replyTo: b.replyTo, unsubscribeLink: b.unsubscribeLink };
  if (b.apiKey === '-') delete next.apiKeyEnc;
  else if (b.apiKey) next.apiKeyEnc = encrypt(b.apiKey.trim());
  if (b.webhookSecret === '-') delete next.webhookSecretEnc;
  else if (b.webhookSecret) next.webhookSecretEnc = encrypt(b.webhookSecret.trim());
  await setSetting('resend', next);
  await audit(s.uid, 'update', 'setting', 'resend', undefined, { fromName: b.fromName, fromEmail: b.fromEmail, replyTo: b.replyTo, apiKeyChanged: !!b.apiKey, webhookSecretChanged: !!b.webhookSecret });
  return { ok: true };
});
