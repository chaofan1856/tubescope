export const dynamic = 'force-dynamic';
import { db } from '@/lib/db';
import { api, HttpError, requireAdmin } from '@/lib/session';
import { audit } from '@/lib/audit';
import { ensureCountry } from '@/lib/channelForm';

/** 简单 CSV 解析：支持双引号转义 */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const t = text.replace(/^﻿/, '');
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (quoted) {
      if (ch === '"' && t[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && t[i + 1] === '\n') i++;
      row.push(cell);
      if (row.some((c) => c.trim())) rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim())) rows.push(row);
  return rows;
}

const COLUMNS = ['youtubeId', 'handle', 'title', 'countryCode', 'categorySlug', 'subscriberCount', 'viewCount', 'isAi', 'aiSubcategory', 'isChinese', 'language', 'note'];

// 批量导入：按 youtubeId 或 handle 匹配，已存在则更新，否则新建。dryRun=1 只校验不写入
export const POST = api(async (req: Request) => {
  const s = await requireAdmin();
  const dry = new URL(req.url).searchParams.get('dryRun') === '1';
  const text = await req.text();
  if (text.length > 5_000_000) throw new HttpError(413, '文件过大，请拆分后导入（单次 5MB 以内）');
  const rows = parseCsv(text);
  if (rows.length < 2) throw new HttpError(400, 'CSV 为空或只有表头');
  const head = rows[0].map((h) => h.trim());
  const idx = (k: string) => head.indexOf(k);
  if (idx('title') < 0 || (idx('youtubeId') < 0 && idx('handle') < 0)) throw new HttpError(400, `表头至少需要 title，以及 youtubeId 或 handle。可用列：${COLUMNS.join(', ')}`);
  const cats = Object.fromEntries((await db.category.findMany()).map((c) => [c.slug, c.id]));
  const errors: string[] = [];
  let created = 0;
  let updatedN = 0;
  for (let r = 1; r < rows.length; r++) {
    const get = (k: string) => (idx(k) >= 0 ? (rows[r][idx(k)] ?? '').trim() : '');
    const line = r + 1;
    const title = get('title');
    const youtubeId = get('youtubeId') || null;
    let handle = get('handle') || null;
    if (handle && !handle.startsWith('@')) handle = `@${handle}`;
    if (!title) {
      errors.push(`第 ${line} 行：缺少 title`);
      continue;
    }
    if (youtubeId && !/^UC[A-Za-z0-9_-]{22}$/.test(youtubeId)) {
      errors.push(`第 ${line} 行：youtubeId 格式错误`);
      continue;
    }
    const num = (k: string) => {
      const v = get(k).replace(/[, _]/g, '');
      return v && /^\d+$/.test(v) ? BigInt(v) : undefined;
    };
    const cat = get('categorySlug');
    if (cat && !cats[cat]) {
      errors.push(`第 ${line} 行：分类 ${cat} 不存在`);
      continue;
    }
    const country = get('countryCode').toUpperCase() || undefined;
    if (country && !/^[A-Z]{2}$/.test(country)) {
      errors.push(`第 ${line} 行：countryCode 应为 2 位字母`);
      continue;
    }
    const data: any = { title, handle: handle || undefined, youtubeId: youtubeId || undefined };
    if (country) data.countryCode = country;
    if (cat) data.categoryId = cats[cat];
    if (num('subscriberCount') !== undefined) data.subscriberCount = num('subscriberCount');
    if (num('viewCount') !== undefined) data.viewCount = num('viewCount');
    if (get('isAi')) data.isAi = ['1', 'true', 'yes', '是'].includes(get('isAi').toLowerCase());
    if (get('aiSubcategory')) data.aiSubcategory = get('aiSubcategory');
    if (get('isChinese')) data.isChinese = ['1', 'true', 'yes', '是'].includes(get('isChinese').toLowerCase());
    if (get('language')) data.language = get('language');
    if (get('note')) data.note = get('note');
    if (dry) continue;
    // 先按 YouTube ID 匹配，再按 handle 匹配（避免手工录入的 @handle 频道和导入的 UC… 频道重复）；
    // handle 匹配到的频道如果已有不同的 YouTube ID，说明不是同一个频道，不合并
    let existing = youtubeId ? await db.channel.findUnique({ where: { youtubeId } }) : null;
    if (!existing && handle) {
      const byHandle = await db.channel.findFirst({ where: { handle: { equals: handle, mode: 'insensitive' } } });
      if (byHandle && (!byHandle.youtubeId || !youtubeId || byHandle.youtubeId === youtubeId)) existing = byHandle;
    }
    await ensureCountry(country);
    if (existing) {
      if ((youtubeId && existing.youtubeId !== youtubeId) || (handle && existing.handle !== handle)) data.lastCheckedAt = null;
      await db.channel.update({ where: { id: existing.id }, data });
      updatedN++;
    } else {
      await db.channel.create({ data: { ...data, source: 'manual' } });
      created++;
    }
  }
  if (!dry) await audit(s.uid, 'import', 'channel', null, undefined, { created, updated: updatedN, errors: errors.length });
  return { ok: true, dryRun: dry, total: rows.length - 1, created, updated: updatedN, errors: errors.slice(0, 200) };
});
