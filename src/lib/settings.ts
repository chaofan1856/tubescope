import { db } from './db';
import { cached, invalidateAll, DATA_TTL } from './cache';
import { decrypt } from './crypto';

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  // 数据库不可用（如构建阶段）时回退到默认值
  const row = await cached(`setting:${key}`, DATA_TTL, () => db.setting.findUnique({ where: { key } })).catch(() => null);
  return row ? { ...fallback, ...(row.value as any) } : fallback;
}

export async function setSetting(key: string, value: unknown) {
  await db.setting.upsert({ where: { key }, create: { key, value: value as any }, update: { value: value as any } });
  invalidateAll();
}

/* ---------- Resend ---------- */
export type ResendStored = {
  apiKeyEnc?: string;
  webhookSecretEnc?: string;
  fromName: string;
  fromEmail: string;
  replyTo: string;
  unsubscribeLink: boolean;
};

export const RESEND_DEFAULT: ResendStored = { fromName: 'TubeScope', fromEmail: '', replyTo: '', unsubscribeLink: true };

export async function getResendConfig() {
  const s = await getSetting<ResendStored>('resend', RESEND_DEFAULT);
  const dbKey = decrypt(s.apiKeyEnc);
  const apiKey = dbKey || process.env.RESEND_API_KEY || '';
  return {
    apiKey,
    apiKeySource: dbKey ? 'db' : process.env.RESEND_API_KEY ? 'env' : 'none',
    webhookSecret: decrypt(s.webhookSecretEnc) || process.env.RESEND_WEBHOOK_SECRET || '',
    fromName: s.fromName || process.env.RESEND_FROM_NAME || 'TubeScope',
    fromEmail: s.fromEmail || process.env.RESEND_FROM_EMAIL || '',
    replyTo: s.replyTo,
    unsubscribeLink: s.unsubscribeLink
  };
}

/* ---------- SEO ---------- */
export type SeoSettings = {
  siteName: string;
  siteUrl: string;
  defaultDescription: string;
  ogImage: string;
  googleVerification: string;
  bingVerification: string;
  sitemapEnabled: boolean;
  disallow: string[];
  jsonLd: boolean;
};

export const SEO_DEFAULT: SeoSettings = {
  siteName: 'TubeScope',
  siteUrl: process.env.SITE_URL || 'http://localhost:3000',
  defaultDescription: '全球 YouTube 博主排行榜：按国家、分类、订阅层级查询订阅 5 万以上的频道，每周更新订阅与播放增长。',
  ogImage: '',
  googleVerification: '',
  bingVerification: '',
  sitemapEnabled: true,
  disallow: ['/admin', '/api', '/account', '/submit'],
  jsonLd: true
};

export async function getSeo(): Promise<SeoSettings> {
  return getSetting<SeoSettings>('seo', SEO_DEFAULT);
}
