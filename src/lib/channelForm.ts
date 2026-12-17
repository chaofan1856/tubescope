import { z } from 'zod';
import { db } from './db';

/** 后台手工维护频道时使用的字段校验 */
export const ChannelInput = z.object({
  title: z.string().min(1, '请填写频道名').max(200),
  youtubeId: z.string().regex(/^UC[A-Za-z0-9_-]{22}$/, '频道 ID 以 UC 开头，共 24 位').optional().nullable().or(z.literal('')),
  handle: z.string().max(100).optional().nullable(),
  description: z.string().max(5000).optional().nullable(),
  thumbnailUrl: z.string().url().max(500).optional().nullable().or(z.literal('')),
  countryCode: z.string().regex(/^[A-Za-z]{2}$/, '国家代码为两位字母').transform((s) => s.toUpperCase()).optional().nullable(),
  categoryId: z.number().int().optional().nullable(),
  language: z.string().max(10).optional().nullable(),
  isAi: z.boolean().optional(),
  isChinese: z.boolean().optional(),
  aiSubcategory: z.string().max(40).optional().nullable(),
  aiShare: z.number().min(0).max(1).optional().nullable(),
  isAiGenerated: z.boolean().optional(),
  status: z.enum(['ACTIVE', 'HIDDEN', 'WATCH', 'REMOVED']).optional(),
  hiddenSubscriberCount: z.boolean().optional(),
  subscriberCount: z.number().int().min(0).optional().nullable(),
  viewCount: z.number().int().min(0).optional().nullable(),
  videoCount: z.number().int().min(0).optional().nullable(),
  lockedFields: z.array(z.string()).optional(),
  note: z.string().max(1000).optional().nullable()
});

export function toChannelData(v: z.infer<typeof ChannelInput>) {
  const d: any = { ...v };
  if (d.youtubeId === '') d.youtubeId = null;
  if (d.thumbnailUrl === '') d.thumbnailUrl = null;
  if (d.handle) d.handle = d.handle.startsWith('@') ? d.handle : `@${d.handle}`;
  for (const k of ['subscriberCount', 'viewCount']) {
    if (d[k] !== undefined) d[k] = d[k] === null ? null : BigInt(d[k]);
  }
  return d;
}

export async function ensureCountry(code?: string | null) {
  if (!code) return;
  await db.country.upsert({ where: { code }, create: { code, name: code, sort: 999 }, update: {} });
}
