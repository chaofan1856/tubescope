// 反爬：在 middleware 里对每个请求做检查（Edge 运行时，不能引用数据库和 Node 模块）。
//
// 原则：宁可放过慢速爬虫，也不挡正常访客。
// 1. 识别抓取程序：空 User-Agent、curl / python-requests / Scrapy / 无头浏览器等直接拒绝。
// 2. 按 IP 限流：页面、接口、预加载分开计数。额度按「多人共用一个出口 IP」留宽；已登录用户和自称搜索引擎的 ×3。
//    超限只是暂时返回 429，窗口过去自动恢复。
// 3. 封禁只针对明显的程序：收到 429 后仍不停手、请求量达到额度 3 倍才记一次违规，30 分钟内 3 次封 15 分钟。
//    预加载是浏览器自动发的，永远不记违规。
// 4. 蜜罐：访问页脚隐藏链接（robots.txt 已禁止）的程序封 30 分钟。
// 5. 封禁按「IP + User-Agent」，同一出口 IP 下的其他人不受影响；已登录用户不受封禁影响。
// 6. 取不到真实访客 IP（内网地址、unknown，多为代理没配好）时，所有人会共用一个计数，因此额度 ×20 且不封禁。
//
// 计数存在进程内存里，单实例部署足够；多实例部署请把 Map 换成 Redis 等共享存储。

import { ipKey, isSharedIp } from './ip';

export type GuardKind = 'page' | 'prefetch' | 'api';

const GOOD_BOT = /googlebot|google-inspectiontool|bingbot|baiduspider|yandex(bot)?|duckduckbot|applebot|sogou|360spider|yisouspider|slurp|facebookexternalhit|twitterbot|linkedinbot|slackbot|telegrambot|discordbot/i;
const BAD_UA =
  /curl|wget|python-requests|python-urllib|aiohttp|httpx|scrapy|go-http-client|java\/|okhttp|node-fetch|undici|axios|libwww|lwp::|httpclient|headlesschrome|phantomjs|puppeteer|playwright|selenium|bytespider|petalbot|mj12bot|dotbot|semrushbot|ahrefsbot|dataforseo|zgrab|masscan|nikto|sqlmap/i;

// [窗口毫秒, 次数]
const LIMITS: Record<GuardKind, [number, number][]> = {
  page: [
    [10_000, 60],
    [5 * 60_000, 600]
  ],
  // 预加载和站内无刷新跳转
  prefetch: [
    [60_000, 400],
    [5 * 60_000, 1000]
  ],
  api: [
    [10_000, 100],
    [5 * 60_000, 1200]
  ]
};

const STRIKE_WINDOW = 30 * 60_000;
const STRIKE_AT = 3; // 请求量达到额度的几倍才记违规
const STRIKES_TO_BAN = 3;
const BAN_MS = 15 * 60_000;
const TRAP_BAN_MS = 30 * 60_000;

const hits = new Map<string, { n: number; reset: number }>();
const strikes = new Map<string, { n: number; reset: number }>();
const banned = new Map<string, number>();
let lastSweep = 0;

function sweep(now: number) {
  if (now - lastSweep < 60_000) return;
  lastSweep = now;
  for (const [k, v] of hits) if (v.reset <= now) hits.delete(k);
  for (const [k, v] of strikes) if (v.reset <= now) strikes.delete(k);
  for (const [k, until] of banned) if (until <= now) banned.delete(k);
}

function count(key: string, windowMs: number, now: number) {
  const b = hits.get(key);
  if (!b || b.reset <= now) {
    const nb = { n: 1, reset: now + windowMs };
    hits.set(key, nb);
    return nb;
  }
  b.n += 1;
  return b;
}

function strike(who: string, now: number) {
  const s = strikes.get(who);
  if (!s || s.reset <= now) strikes.set(who, { n: 1, reset: now + STRIKE_WINDOW });
  else if (++s.n >= STRIKES_TO_BAN) {
    banned.set(who, now + BAN_MS);
    strikes.delete(who);
  }
}

export type GuardResult = { status: 403 | 429; reason: string; retryAfter: number } | null;

export function isGoodBot(ua: string) {
  return GOOD_BOT.test(ua);
}

export function checkRequest(o: { ip: string; ua: string; path: string; kind: GuardKind; loggedIn: boolean }): GuardResult {
  const now = Date.now();
  sweep(now);
  const { ua, path, kind, loggedIn } = o;
  const ip = ipKey(o.ip);
  const shared = isSharedIp(o.ip);
  const canBan = !shared && !loggedIn;
  const who = `${ip}|${ua.slice(0, 200)}`;

  if (canBan) {
    const until = banned.get(who);
    if (until && until > now) return { status: 403, reason: 'banned', retryAfter: Math.ceil((until - now) / 1000) };
  }

  // 蜜罐：User-Agent 可以伪造成搜索引擎，而真正的搜索引擎遵守 robots.txt，不会访问这里
  if (path.startsWith('/hp/')) {
    if (canBan) banned.set(who, now + TRAP_BAN_MS);
    return { status: 403, reason: 'trap', retryAfter: canBan ? TRAP_BAN_MS / 1000 : 0 };
  }

  if (!ua.trim() || BAD_UA.test(ua)) return { status: 403, reason: 'ua', retryAfter: 0 };

  // 搜索引擎的 User-Agent 无法在这里验证真假（需要反向 DNS），所以只放宽额度，不给其他豁免
  const factor = shared ? 20 : loggedIn || isGoodBot(ua) ? 3 : 1;
  let over: GuardResult = null;
  for (const [win, base] of LIMITS[kind]) {
    const max = base * factor;
    const b = count(`${kind}:${win}:${ip}`, win, now);
    if (b.n <= max) continue;
    // 同一窗口内只记一次违规
    if (canBan && kind !== 'prefetch' && b.n === max * STRIKE_AT) strike(who, now);
    over = { status: 429, reason: 'rate', retryAfter: Math.ceil((b.reset - now) / 1000) };
    break; // 被短窗口挡下的请求不占用长窗口额度
  }
  return over;
}

export { ipFromHeaders as requestIp } from './ip';

export function guardStats() {
  return { tracked: hits.size, strikes: strikes.size, banned: banned.size };
}
