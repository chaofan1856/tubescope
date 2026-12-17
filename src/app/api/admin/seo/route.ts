export const dynamic = 'force-dynamic';
import { z } from 'zod';
import { db } from '@/lib/db';
import { api, requireAdmin } from '@/lib/session';
import { getSeo, setSetting } from '@/lib/settings';
import { PAGE_TYPES, SEO_TEMPLATE_DEFAULTS } from '@/lib/seo';
import { audit } from '@/lib/audit';

export const GET = api(async () => {
  await requireAdmin();
  const [settings, rows] = await Promise.all([getSeo(), db.seoTemplate.findMany()]);
  const map = Object.fromEntries(rows.map((r) => [r.pageType, r]));
  return {
    settings,
    templates: PAGE_TYPES.map((p) => ({ ...p, ...(SEO_TEMPLATE_DEFAULTS[p.key] || {}), noindex: !!SEO_TEMPLATE_DEFAULTS[p.key]?.noindex, ...(map[p.key] ? { title: map[p.key].title, description: map[p.key].description, noindex: map[p.key].noindex } : {}) }))
  };
});

const Body = z.object({
  settings: z
    .object({
      siteName: z.string().min(1).max(60),
      siteUrl: z.string().url('网站地址格式不正确'),
      defaultDescription: z.string().max(300),
      ogImage: z.string().url().or(z.literal('')),
      googleVerification: z.string().max(200),
      bingVerification: z.string().max(200),
      sitemapEnabled: z.boolean(),
      disallow: z.array(z.string().max(100)).max(50),
      jsonLd: z.boolean()
    })
    .optional(),
  template: z.object({ pageType: z.string(), title: z.string().min(1).max(200), description: z.string().max(400), noindex: z.boolean() }).optional()
});

export const PUT = api(async (req: Request) => {
  const s = await requireAdmin();
  const b = Body.parse(await req.json());
  if (b.settings) {
    await setSetting('seo', b.settings);
    await audit(s.uid, 'update', 'setting', 'seo', undefined, b.settings);
  }
  if (b.template) {
    const { pageType, ...rest } = b.template;
    await db.seoTemplate.upsert({ where: { pageType }, create: { pageType, title: rest.title, description: rest.description, noindex: rest.noindex }, update: rest });
    await audit(s.uid, 'update', 'seoTemplate', pageType, undefined, rest);
  }
  return { ok: true };
});
