import { sitemapCount, sitemapEntries, siteBase, urlset, xml } from '@/lib/sitemap';

export const dynamic = 'force-dynamic';

// /sitemap/0.xml、/sitemap/1.xml …
export async function GET(_req: Request, { params }: { params: { file: string } }) {
  const m = /^(\d+)\.xml$/.exec(params.file);
  const { seo, base } = await siteBase();
  if (!m || !seo.sitemapEnabled) return new Response('Not found', { status: 404 });
  const id = Number(m[1]);
  if (id >= (await sitemapCount())) return new Response('Not found', { status: 404 });
  return xml(urlset(await sitemapEntries(id, base)));
}
