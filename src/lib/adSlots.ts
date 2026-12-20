// 广告位目录与纯函数：服务端和客户端（后台页面）都可以引用
export type AdVariant = 'bar' | 'banner' | 'card' | 'rect';

/** 固定广告位目录：前台按 key 取广告，后台按 key 投放 */
export const AD_SLOTS = [
  { key: 'nav_bar', name: '导航下方通栏', where: '全站每个页面，导航菜单下方', variant: 'bar', size: '1200×60', mobile: '750×120' },
  { key: 'home_1', name: '首页推荐位 1', where: '首页数据卡片区', variant: 'card', size: '600×160', mobile: '750×200' },
  { key: 'home_2', name: '首页推荐位 2', where: '首页数据卡片区', variant: 'card', size: '600×160', mobile: '750×200' },
  { key: 'rank_banner', name: '排行榜通栏广告', where: '排行榜列表上方', variant: 'banner', size: '1200×90', mobile: '750×200' },
  { key: 'ai_banner', name: 'AI 专题赞助位', where: 'AI 博主列表上方', variant: 'banner', size: '1200×90', mobile: '750×200' },
  { key: 'chinese_banner', name: '中文博主赞助位', where: '中文博主列表上方', variant: 'banner', size: '1200×90', mobile: '750×200' },
  { key: 'top_banner', name: '榜单页广告', where: '榜单大全各榜单页', variant: 'banner', size: '1200×90', mobile: '750×200' },
  { key: 'channel_top', name: '频道详情页通栏', where: '频道详情页标题下方', variant: 'banner', size: '728×90', mobile: '750×200' },
  { key: 'channel_side', name: '详情页侧栏广告', where: '频道详情页右侧', variant: 'rect', size: '300×250', mobile: '' },
  { key: 'channel_bottom', name: '详情页底部通栏', where: '频道详情页底部', variant: 'banner', size: '1200×90', mobile: '750×200' }
] as const satisfies readonly { key: string; name: string; where: string; variant: AdVariant; size: string; mobile: string }[];

export type AdSlotKey = (typeof AD_SLOTS)[number]['key'];
export const AD_SLOT_KEYS = AD_SLOTS.map((s) => s.key) as [AdSlotKey, ...AdSlotKey[]];
export const slotInfo = (key: string) => AD_SLOTS.find((s) => s.key === key);

export const AD_IMAGE_MAX = 1.5 * 1024 * 1024;

export type AdState = 'live' | 'scheduled' | 'ended' | 'off';
export function adState(a: { enabled: boolean; startAt: Date | string; endAt: Date | string | null }, now = Date.now()): AdState {
  if (!a.enabled) return 'off';
  if (a.endAt && new Date(a.endAt).getTime() <= now) return 'ended';
  if (new Date(a.startAt).getTime() > now) return 'scheduled';
  return 'live';
}

