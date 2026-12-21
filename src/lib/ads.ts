import { db } from './db';
import type { AdSlotKey } from './adSlots';

export * from './adSlots';

export type LiveAd = {
  id: string;
  slot: string;
  title: string;
  subtitle: string | null;
  cta: string | null;
  advertiser: string | null;
  imageId: string | null;
  mobileImageId: string | null;
  lang: string;
  weight: number;
  startAt: Date;
  endAt: Date | null;
};

// 所有启用中的广告缓存在进程内存里 60 秒：前台每次渲染不再查库；后台保存后立即清空
let cache: { at: number; ads: LiveAd[] } | null = null;
const TTL = 60_000;

export function clearAdCache() {
  cache = null;
}

async function enabledAds(): Promise<LiveAd[]> {
  if (cache && Date.now() - cache.at < TTL) return cache.ads;
  const now = new Date();
  const ads = await db.ad
    .findMany({
      where: { enabled: true, OR: [{ endAt: null }, { endAt: { gt: now } }] },
      select: { id: true, slot: true, title: true, subtitle: true, cta: true, advertiser: true, imageId: true, mobileImageId: true, lang: true, weight: true, startAt: true, endAt: true }
    })
    .catch(() => null);
  // 查询失败时不缓存，下次请求重试（沿用上一次的缓存，没有则显示占位）
  if (!ads) return cache?.ads ?? [];
  cache = { at: Date.now(), ads };
  return ads;
}

/** 取某个广告位当前在投的一条广告（多条时按权重随机轮播），没有则返回 null。
 *  广告语言只分中文 / 英文：投给英文的广告也展示给其他外语访客 */
export async function pickAd(slot: AdSlotKey, lang: string): Promise<LiveAd | null> {
  const now = Date.now();
  const list = (await enabledAds()).filter(
    (a) => a.slot === slot && (a.lang === 'all' || a.lang === lang || (a.lang === 'en' && lang !== 'zh')) && a.startAt.getTime() <= now && (!a.endAt || a.endAt.getTime() > now)
  );
  if (!list.length) return null;
  const total = list.reduce((s, a) => s + Math.max(1, a.weight), 0);
  let r = Math.random() * total;
  for (const a of list) {
    r -= Math.max(1, a.weight);
    if (r < 0) return a;
  }
  return list[0];
}

/** 识别图片真实格式（只认文件头，不信任上传时声明的类型）；不接受 SVG，避免脚本注入 */
export function sniffImage(b: Uint8Array): string | null {
  if (b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png';
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.length > 6 && b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38) return 'image/gif';
  if (b.length > 12 && String.fromCharCode(...b.slice(0, 4)) === 'RIFF' && String.fromCharCode(...b.slice(8, 12)) === 'WEBP') return 'image/webp';
  return null;
}
