import type { MetadataRoute } from 'next';
import { siteBase } from '@/lib/sitemap';

export const dynamic = 'force-dynamic';

export default async function robots(): Promise<MetadataRoute.Robots> {
  const { seo, base } = await siteBase();
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: [...seo.disallow, '/hp/'] }],
    sitemap: seo.sitemapEnabled ? `${base}/sitemap.xml` : undefined,
    host: base
  };
}
