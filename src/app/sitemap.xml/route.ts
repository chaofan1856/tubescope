import { sitemapCount, siteBase, xml } from '@/lib/sitemap';
import { escapeHtml } from '@/lib/safe';

export const dynamic = 'force-dynamic';

// 站点地图索引，列出所有分片
export async function GET() {
  const { seo, base } = await siteBase();
  if (!seo.sitemapEnabled) return new Response('Not found', { status: 404 });
  const n = await sitemapCount();
  const items = Array.from({ length: n }, (_, i) => `<sitemap><loc>${escapeHtml(`${base}/sitemap/${i}.xml`)}</loc></sitemap>`).join('\n');
  return xml(`<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${items}\n</sitemapindex>`);
}
