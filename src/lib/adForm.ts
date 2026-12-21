import { z } from 'zod';
import { AD_SLOT_KEYS } from './adSlots';

const opt = (max: number) => z.string().trim().max(max).nullish().transform((v) => v || null);

export const AdBody = z
  .object({
    slot: z.enum(AD_SLOT_KEYS, { message: '请选择广告位' }),
    advertiser: opt(60),
    title: z.string().trim().min(1, '请填写广告标题').max(60, '标题最多 60 字'),
    subtitle: opt(120),
    cta: opt(16),
    linkUrl: z.string().trim().url('链接格式不正确').refine((u) => /^https?:\/\//i.test(u), '链接需以 http:// 或 https:// 开头'),
    imageId: opt(40),
    mobileImageId: opt(40),
    lang: z.enum(['all', 'zh', 'en']).default('all'),
    weight: z.number().int().min(1, "权重最小为 1").max(100, "权重最大为 100").nullish().transform((v) => v ?? 1),
    enabled: z.boolean().default(true),
    startAt: z.coerce.date(),
    endAt: z.coerce.date().nullish().transform((v) => v || null),
    note: opt(300)
  })
  .refine((b) => !b.endAt || b.endAt > b.startAt, { message: '结束时间要晚于开始时间', path: ['endAt'] });
