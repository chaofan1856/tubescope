export const dynamic = 'force-dynamic';
import { cdb } from '@/lib/cache';
import { categoryLabel, countryLabel, isLang, localeOf, translate, type Lang } from '@/lib/i18n';
import '@/lib/i18n/server';
import { clientIp, hit } from '@/lib/ratelimit';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
// 估算文字宽度：中日韩等宽字符约 12px，其他约 6.8px
const width = (s: string) => [...s].reduce((w, c) => w + (c.codePointAt(0)! > 0x2e7f ? 12 : 6.8), 0);

/** 可嵌入的名次徽章：/api/badge/<频道 id>?by=category|country|global&hl=en */
export async function GET(req: Request, { params }: { params: { id: string } }) {
  if (!hit(`badge:${clientIp()}`, 600, 60_000)) return new Response('Too many requests', { status: 429 });
  const sp = new URL(req.url).searchParams;
  const hl = sp.get('hl');
  const lang: Lang = isLang(hl) ? hl : 'zh';
  const by = sp.get('by') === 'country' || sp.get('by') === 'global' ? sp.get('by') : 'category';
  const c = await cdb.channel.findFirst({
    where: { id: params.id, status: 'ACTIVE' },
    select: { rankGlobal: true, rankCountry: true, rankCategory: true, countryCode: true, country: { select: { name: true } }, category: { select: { name: true, nameEn: true, parent: { select: { name: true, nameEn: true } } } } }
  });
  const rank = !c ? null : by === 'country' ? c.rankCountry : by === 'global' ? c.rankGlobal : c.rankCategory;
  if (!c || !rank) return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'public, max-age=300' } });
  const scope = by === 'country' ? countryLabel(c.countryCode, c.country?.name, lang) : by === 'global' ? translate(lang, '全球') : categoryLabel(c.category?.parent ?? c.category, lang);
  const left = 'TubeScope';
  const right = `#${rank.toLocaleString(localeOf(lang))} ${scope}`;
  const lw = Math.round(width(left)) + 18;
  const rw = Math.round(width(right)) + 20;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${lw + rw}" height="24" role="img" aria-label="${esc(`${left}: ${right}`)}"><title>${esc(`${left}: ${right}`)}</title><clipPath id="r"><rect width="${lw + rw}" height="24" rx="6"/></clipPath><g clip-path="url(#r)"><rect width="${lw}" height="24" fill="#111827"/><rect x="${lw}" width="${rw}" height="24" fill="#4F46E5"/></g><g fill="#fff" font-family="system-ui,-apple-system,Segoe UI,Roboto,sans-serif" font-size="12" font-weight="600" text-anchor="middle"><text x="${lw / 2}" y="16">${left}</text><text x="${lw + rw / 2}" y="16">${esc(right)}</text></g></svg>`;
  return new Response(svg, { headers: { 'Content-Type': 'image/svg+xml; charset=utf-8', 'Cache-Control': 'public, max-age=21600', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'" } });
}
