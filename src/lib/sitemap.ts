import { cdb } from './cache';
import { getSeo } from '@/lib/settings';
import { topSitemapPaths } from '@/lib/top';

const CHUNK = 45000; // 单个 sitemap 上限 5 万条，留余量

type Entry = { url: string; lastModified?: Date | string; changeFrequency?: string; priority?: number };

/** 分片数量：0 号为静态页与分类/国家榜，1..N 为频道页 */
export async function sitemapCount(): Promise<number> {
  const n = await cdb.channel.count({ where: { status: 'ACTIVE' } }).catch(() => 0);
  return Math.max(1, Math.ceil(n / CHUNK)) + 1;
}

export async function sitemapEntries(id: number, base: string): Promise<Entry[]> {
  if (id === 0) {
    const [cats, countries, tops] = await Promise.all([cdb.category.findMany({ select: { slug: true } }), cdb.country.findMany({ select: { code: true } }), topSitemapPaths()]);
    return [
      { url: `${base}/`, changeFrequency: 'weekly', priority: 1 },
      { url: `${base}/rank`, changeFrequency: 'weekly', priority: 0.9 },
      { url: `${base}/ai`, changeFrequency: 'weekly', priority: 0.9 },
      { url: `${base}/chinese`, changeFrequency: 'weekly', priority: 0.9 },
      // 英文版入口（?hl=en 由 middleware 切换语言）
      ...['/', '/rank', '/ai', '/chinese', '/distribution'].map((p) => ({ url: `${base}${p}?hl=en`, changeFrequency: 'weekly', priority: 0.7 })),
      { url: `${base}/distribution`, changeFrequency: 'weekly', priority: 0.6 },
      { url: `${base}/advertise`, changeFrequency: 'monthly', priority: 0.3 },
      ...cats.map((c) => ({ url: `${base}/rank?cat=${c.slug}`, changeFrequency: 'weekly', priority: 0.8 })),
      ...countries.map((c) => ({ url: `${base}/rank?country=${c.code}`, changeFrequency: 'weekly', priority: 0.8 })),
      // 长尾榜单页：只列频道数达到收录门槛的，中英文各一条
      { url: `${base}/top`, changeFrequency: 'weekly', priority: 0.8 },
      { url: `${base}/top?hl=en`, changeFrequency: 'weekly', priority: 0.6 },
      ...tops.flatMap((p) => [
        { url: `${base}${p}`, changeFrequency: 'weekly', priority: 0.7 },
        { url: `${base}${p}?hl=en`, changeFrequency: 'weekly', priority: 0.5 }
      ])
    ];
  }
  const rows = await cdb.channel.findMany({
    where: { status: 'ACTIVE' },
    orderBy: { id: 'asc' },
    skip: (id - 1) * CHUNK,
    take: CHUNK,
    select: { id: true, lastSyncedAt: true, updatedAt: true }
  });
  return rows.map((r) => ({ url: `${base}/channel/${r.id}`, lastModified: r.lastSyncedAt || r.updatedAt, changeFrequency: 'weekly', priority: 0.6 }));
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function xml(body: string, status = 200) {
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n${body}`, {
    status,
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' }
  });
}

export function urlset(entries: Entry[]) {
  const items = entries
    .map((e) => {
      const lm = e.lastModified ? `<lastmod>${new Date(e.lastModified).toISOString()}</lastmod>` : '';
      const cf = e.changeFrequency ? `<changefreq>${e.changeFrequency}</changefreq>` : '';
      const pr = e.priority != null ? `<priority>${e.priority}</priority>` : '';
      return `<url><loc>${esc(e.url)}</loc>${lm}${cf}${pr}</url>`;
    })
    .join('\n');
  return `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${items}\n</urlset>`;
}

export async function siteBase() {
  const seo = await getSeo();
  return { seo, base: seo.siteUrl.replace(/\/$/, '') };
}
