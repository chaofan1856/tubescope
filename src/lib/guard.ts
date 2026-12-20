// 反爬：在 middleware 里对每个请求做检查（Edge 运行时，不能引用数据库和 Node 模块）。
//
// 1. 识别抓取程序：空 User-Agent、curl / python-requests / Scrapy / 无头浏览器等直接拒绝。
// 2. 按 IP 限流：页面、接口、预加载分开计数，短窗口防突发，长窗口防慢速爬取。
//    搜索引擎爬虫和已登录用户额度更高；考虑到运营商 NAT 多人共用一个 IP，额度留得比较宽。
// 3. 屡次超限：30 分钟内超限 5 次，封禁 30 分钟。
// 4. 蜜罐：页脚有一个对人不可见、robots.txt 禁止抓取的链接，访问它的程序直接封禁 1 小时。
//
// 计数存在进程内存里，单实例部署足够；多实例部署请把 Map 换成 Redis 等共享存储。

export type GuardKind = 'page' | 'prefetch' | 'api';

const GOOD_BOT = /googlebot|google-inspectiontool|bingbot|baiduspider|yandex(bot)?|duckduckbot|applebot|sogou|360spider|yisouspider|slurp|facebookexternalhit|twitterbot|linkedinbot|slackbot|telegrambot|discordbot/i;
const BAD_UA =
  /curl|wget|python-requests|python-urllib|aiohttp|httpx|scrapy|go-http-client|java\/|okhttp|node-fetch|undici|axios|libwww|lwp::|httpclient|headlesschrome|phantomjs|puppeteer|playwright|selenium|bytespider|petalbot|mj12bot|dotbot|semrushbot|ahrefsbot|dataforseo|zgrab|masscan|nikto|sqlmap/i;

// [窗口毫秒, 次数]
const LIMITS: Record<GuardKind, [number, number][]> = {
  page: [
    [10_000, 30],
    [5 * 60_000, 200]
  ],
  prefetch: [[60_000, 300]],
  api: [
    [10_000, 60],
    [5 * 60_000, 600]
  ]
};

const STRIKE_WINDOW = 30 * 60_000;
const STRIKES_TO_BAN = 5;
const BAN_MS = 30 * 60_000;
const TRAP_BAN_MS = 60 * 60_000;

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

function strike(ip: string, now: number) {
  const s = strikes.get(ip);
  if (!s || s.reset <= now) strikes.set(ip, { n: 1, reset: now + STRIKE_WINDOW });
  else if (++s.n >= STRIKES_TO_BAN) {
    banned.set(ip, now + BAN_MS);
    strikes.delete(ip);
  }
}

export type GuardResult = { status: 403 | 429; reason: string; retryAfter: number } | null;

export function isGoodBot(ua: string) {
  return GOOD_BOT.test(ua);
}

export function checkRequest(o: { ip: string; ua: string; path: string; kind: GuardKind; loggedIn: boolean }): GuardResult {
  const now = Date.now();
  sweep(now);
  const { ip, ua, path, kind } = o;
  const goodBot = isGoodBot(ua);

  const until = banned.get(ip);
  if (until && until > now) return { status: 403, reason: 'banned', retryAfter: Math.ceil((until - now) / 1000) };

  if (path.startsWith('/hp/')) {
    // 搜索引擎遵守 robots.txt，不会来这里；即使来了也只拒绝本次请求，不封禁
    if (!goodBot) banned.set(ip, now + TRAP_BAN_MS);
    return { status: 403, reason: 'trap', retryAfter: TRAP_BAN_MS / 1000 };
  }

  if (!ua.trim() || (!goodBot && BAD_UA.test(ua))) return { status: 403, reason: 'ua', retryAfter: 0 };

  const factor = goodBot ? 4 : o.loggedIn ? 3 : 1;
  for (const [win, max] of LIMITS[kind]) {
    const b = count(`${kind}:${win}:${ip}`, win, now);
    if (b.n > max * factor) {
      // 同一窗口内只记一次违规
      if (b.n === max * factor + 1) strike(ip, now);
      return { status: 429, reason: 'rate', retryAfter: Math.ceil((b.reset - now) / 1000) };
    }
  }
  return null;
}

export { ipFromHeaders as requestIp } from './ip';

export function guardStats() {
  return { tracked: hits.size, strikes: strikes.size, banned: banned.size };
}
