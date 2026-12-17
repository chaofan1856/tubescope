// 纠错 / 认领的公共逻辑：管理员审核通过和认领人直接修改都走这里
import { db } from './db';
import { audit } from './audit';
import { AI_SUBCATEGORIES } from './constants';

export type CorrectionPayload = { countryCode?: string | null; categorySlug?: string | null; isAi?: boolean | null; aiSubcategory?: string | null; isChinese?: boolean | null };

/** 只接受合法值：国家必须是已存在的两位大写代码，AI 子类必须在固定列表内 */
export async function applyCorrection(channelId: string, payload: CorrectionPayload, actorId: string) {
  const before = await db.channel.findUnique({ where: { id: channelId } });
  if (!before) throw new Error('对应频道不存在');
  const data: Record<string, unknown> = {};
  const lock = new Set(before.lockedFields);
  if (payload.countryCode && /^[A-Z]{2}$/.test(payload.countryCode) && (await db.country.findUnique({ where: { code: payload.countryCode } }))) {
    data.countryCode = payload.countryCode;
    lock.add('countryCode');
  }
  if (payload.categorySlug) {
    const cat = await db.category.findUnique({ where: { slug: payload.categorySlug } });
    if (cat) {
      data.categoryId = cat.id;
      lock.add('categoryId');
    }
  }
  if (typeof payload.isAi === 'boolean') {
    data.isAi = payload.isAi;
    lock.add('isAi');
  }
  if (typeof payload.isChinese === 'boolean') {
    data.isChinese = payload.isChinese;
    lock.add('isChinese');
  }
  if (payload.aiSubcategory && AI_SUBCATEGORIES.includes(payload.aiSubcategory)) {
    data.aiSubcategory = payload.aiSubcategory;
    lock.add('aiSubcategory');
  }
  if (!Object.keys(data).length) return { changed: false };
  data.lockedFields = [...lock];
  const after = await db.channel.update({ where: { id: channelId }, data });
  await audit(actorId, 'correction', 'channel', channelId, before, after);
  return { changed: true };
}
