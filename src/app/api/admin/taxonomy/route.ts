export const dynamic = 'force-dynamic';
import { z } from 'zod';
import { db } from '@/lib/db';
import { api, HttpError, requireAdmin } from '@/lib/session';
import { audit } from '@/lib/audit';

const Body = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('category'),
    op: z.enum(['create', 'update', 'delete']),
    id: z.number().int().optional(),
    slug: z.string().regex(/^[a-z0-9-]+$/, 'slug 只能包含小写字母、数字和短横线').max(60).optional(),
    name: z.string().min(1).max(40).optional(),
    nameEn: z.string().max(60).nullable().optional(),
    parentId: z.number().int().nullable().optional(),
    sort: z.number().int().nullish()
  }),
  z.object({
    kind: z.literal('country'),
    op: z.enum(['create', 'update', 'delete']),
    code: z.string().regex(/^[A-Z]{2}$/, '国家代码为 2 位大写字母'),
    name: z.string().min(1).max(40).optional(),
    sort: z.number().int().nullish()
  })
]);

/** 分类只支持两级：上级必须是一级分类，有子分类的分类不能再挂到别的分类下 */
async function assertParentOk(parentId: number, selfId: number | null) {
  const parent = await db.category.findUnique({ where: { id: parentId }, select: { parentId: true } });
  if (!parent) throw new HttpError(400, '上级分类不存在');
  if (parent.parentId) throw new HttpError(400, '上级只能选一级分类（只支持两级）');
  if (selfId && (await db.category.count({ where: { parentId: selfId } }))) throw new HttpError(400, '该分类下有子分类，不能再设上级');
}

export const GET = api(async () => {
  await requireAdmin();
  const [categories, countries, catCounts, countryCounts] = await Promise.all([
    db.category.findMany({ orderBy: [{ parentId: 'asc' }, { sort: 'asc' }] }),
    db.country.findMany({ orderBy: [{ sort: 'asc' }, { code: 'asc' }] }),
    db.channel.groupBy({ by: ['categoryId'], _count: true }),
    db.channel.groupBy({ by: ['countryCode'], _count: true })
  ]);
  const cc = Object.fromEntries(catCounts.map((c) => [String(c.categoryId), c._count]));
  const nc = Object.fromEntries(countryCounts.map((c) => [String(c.countryCode), c._count]));
  return { categories: categories.map((c) => ({ ...c, channels: cc[String(c.id)] || 0 })), countries: countries.map((c) => ({ ...c, channels: nc[c.code] || 0 })) };
});

export const POST = api(async (req: Request) => {
  const s = await requireAdmin();
  const b = Body.parse(await req.json());
  if (b.kind === 'category') {
    if (b.op === 'create') {
      if (!b.slug || !b.name) throw new HttpError(400, '请填写 slug 和名称');
      if (b.parentId) await assertParentOk(b.parentId, null);
      const c = await db.category.create({ data: { slug: b.slug, name: b.name, nameEn: b.nameEn || null, parentId: b.parentId ?? null, sort: b.sort ?? 0 } });
      await audit(s.uid, 'create', 'category', String(c.id), undefined, c);
    } else if (b.op === 'update') {
      if (!b.id) throw new HttpError(400, '缺少 id');
      if (b.parentId === b.id) throw new HttpError(400, '不能把自己设为上级');
      if (b.parentId) await assertParentOk(b.parentId, b.id);
      const c = await db.category.update({ where: { id: b.id }, data: { slug: b.slug, name: b.name, nameEn: b.nameEn === undefined ? undefined : b.nameEn || null, parentId: b.parentId, sort: b.sort === null ? 0 : b.sort } });
      await audit(s.uid, 'update', 'category', String(c.id), undefined, c);
    } else {
      if (!b.id) throw new HttpError(400, '缺少 id');
      const [n, kids] = await Promise.all([db.channel.count({ where: { categoryId: b.id } }), db.category.count({ where: { parentId: b.id } })]);
      if (n || kids) throw new HttpError(409, `该分类下还有 ${n} 个频道、${kids} 个子分类，请先迁移`);
      await db.category.delete({ where: { id: b.id } });
      await audit(s.uid, 'delete', 'category', String(b.id));
    }
  } else {
    if (b.op === 'create' || b.op === 'update') {
      const c = await db.country.upsert({ where: { code: b.code }, create: { code: b.code, name: b.name || b.code, sort: b.sort ?? 0 }, update: { name: b.name, sort: b.sort === null ? 0 : b.sort } });
      await audit(s.uid, b.op, 'country', c.code, undefined, c);
    } else {
      const n = await db.channel.count({ where: { countryCode: b.code } });
      if (n) throw new HttpError(409, `还有 ${n} 个频道属于该国家，不能删除`);
      await db.country.delete({ where: { code: b.code } });
      await audit(s.uid, 'delete', 'country', b.code);
    }
  }
  return { ok: true };
});
