// 取客户端 IP（只用于限流和反爬，不落库）。Edge 和 Node 运行时都能用。
//
// X-Forwarded-For 的左边部分可以被客户端随意伪造，只有最右边、由自己的反向代理追加的那一项可信。
// - 默认 TRUSTED_PROXY_HOPS=1：网站前面有一层 Nginx / Caddy（proxy_add_x_forwarded_for），取最右边一项。
// - 前面有两层代理（如 CDN → Nginx）时设为 2，以此类推。
// - 用 Cloudflare 时可设 CLIENT_IP_HEADER=cf-connecting-ip（必须确保源站只接受 Cloudflare 的请求）。
// 注意：Next.js 直接对公网开放、前面没有代理时，客户端发来的 X-Forwarded-For 会原样保留，IP 可被伪造，
// 生产环境请务必在前面放一层反向代理。
type H = { get(name: string): string | null };

export function ipFromHeaders(h: H): string {
  const custom = (process.env.CLIENT_IP_HEADER || '').trim().toLowerCase();
  if (custom) {
    const v = h.get(custom);
    if (v) return v.split(',')[0].trim();
  }
  const list = (h.get('x-forwarded-for') || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const hops = Math.max(1, Math.floor(Number(process.env.TRUSTED_PROXY_HOPS) || 1));
  return list[Math.max(0, list.length - hops)] || h.get('x-real-ip') || 'unknown';
}

/** 取不到真实访客 IP：没有 IP，或拿到的是内网 / 本机地址（多为反向代理没有正确传递） */
export function isSharedIp(ip: string): boolean {
  const v = ip.toLowerCase().replace(/^::ffff:/, '');
  if (!/[.:]/.test(v)) return true; // unknown 等
  if (v.includes(':')) return v === '::1' || /^f[cd]|^fe[89ab]/.test(v);
  return /^(10\.|127\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/.test(v);
}

/** 限流用的键：IPv6 用户通常独占一个 /64 并频繁更换地址，按前 4 段归并；IPv4 原样 */
export function ipKey(ip: string): string {
  const v = ip.toLowerCase().replace(/^::ffff:(?=\d+\.)/, '');
  if (!v.includes(':')) return v;
  const [head, tail] = v.split('::');
  const h = head ? head.split(':') : [];
  const t = tail ? tail.split(':') : [];
  const full = tail === undefined ? h : [...h, ...Array(Math.max(0, 8 - h.length - t.length)).fill('0'), ...t];
  return full.slice(0, 4).map((x) => x.replace(/^0+(?=.)/, '')).join(':');
}
