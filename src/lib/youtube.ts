// YouTube Data API v3：channels.list 每次最多 50 个 ID，消耗 1 个配额单位
const API = 'https://www.googleapis.com/youtube/v3';

export type YtChannel = {
  youtubeId: string;
  title: string;
  description: string;
  handle: string | null;
  thumbnailUrl: string | null;
  country: string | null;
  publishedAt: string | null;
  subscriberCount: number | null;
  hiddenSubscriberCount: boolean;
  viewCount: number | null;
  videoCount: number | null;
  topics: string[];
  language: string | null; // 频道设置的默认语言，如 en、zh
};

function map(item: any): YtChannel {
  const sn = item.snippet || {};
  const st = item.statistics || {};
  return {
    youtubeId: item.id,
    title: sn.title || '',
    description: sn.description || '',
    handle: sn.customUrl ? (sn.customUrl.startsWith('@') ? sn.customUrl : `@${sn.customUrl}`) : null,
    thumbnailUrl: sn.thumbnails?.medium?.url || sn.thumbnails?.default?.url || null,
    country: sn.country || null,
    publishedAt: sn.publishedAt || null,
    subscriberCount: st.hiddenSubscriberCount ? null : st.subscriberCount ? Number(st.subscriberCount) : null,
    hiddenSubscriberCount: !!st.hiddenSubscriberCount,
    viewCount: st.viewCount ? Number(st.viewCount) : null,
    videoCount: st.videoCount ? Number(st.videoCount) : null,
    language: sn.defaultLanguage ? String(sn.defaultLanguage).split('-')[0].toLowerCase() : null,
    topics: (item.topicDetails?.topicCategories || []).map((u: string) => decodeURIComponent(u.split('/').pop() || ''))
  };
}

export class YtError extends Error {
  constructor(
    message: string,
    public status: number,
    public reason: string
  ) {
    super(message);
  }
  /** 当天配额用完：继续请求也只会失败 */
  get quota() {
    return this.reason === 'quotaExceeded' || this.reason === 'dailyLimitExceeded';
  }
  /** 密钥无效、API 未启用等：重试没有意义 */
  get fatal() {
    return this.quota || this.status === 401 || (this.status === 403 && !this.retryable) || /API key/i.test(this.message);
  }
  get retryable() {
    return this.status === 0 || this.status === 429 || this.status >= 500 || /rateLimitExceeded/i.test(this.reason);
  }
}

/** 自动重试的次数：重试同样消耗配额 */
export const ytStats = { retries: 0 };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** 发一次请求；网络错误、5xx、短时限流自动重试。retries=0 时只请求一次 */
export async function ytGet(path: string, params: Record<string, string>, key: string, retries = 0): Promise<any> {
  const url = `${process.env.YOUTUBE_API_BASE || API}/${path}?${new URLSearchParams({ ...params, key })}`;
  for (let i = 0; ; i++) {
    let err: YtError;
    try {
      const r = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(20_000) });
      const j = await r.json().catch(() => null);
      if (r.ok && j) return j;
      err = new YtError(j?.error?.message || `YouTube API ${r.status}`, r.ok ? 0 : r.status, j?.error?.errors?.[0]?.reason || '');
    } catch (e: any) {
      err = new YtError(`连接 YouTube API 失败：${e?.name === 'TimeoutError' ? '超时' : e?.cause?.code || e?.message}`, 0, 'network');
    }
    if (!err.retryable || i >= retries) throw err;
    ytStats.retries += 1;
    await sleep(1000 * 2 ** i + Math.random() * 500);
  }
}

const PART = 'snippet,statistics,topicDetails';

export async function fetchChannelsByIds(ids: string[], key: string, retries = 0): Promise<YtChannel[]> {
  if (!ids.length) return [];
  const j = await ytGet('channels', { part: PART, id: ids.slice(0, 50).join(','), maxResults: '50' }, key, retries);
  return (j.items || []).map(map);
}

export async function fetchChannelByHandle(handle: string, key: string, retries = 0): Promise<YtChannel | null> {
  const h = handle.startsWith('@') ? handle : `@${handle}`;
  const j = await ytGet('channels', { part: PART, forHandle: h }, key, retries);
  return j.items?.[0] ? map(j.items[0]) : null;
}

/** 解析用户输入：频道链接、@handle 或 UC 开头的频道 ID */
export function parseChannelInput(input: string): { youtubeId?: string; handle?: string } | null {
  const s = input.trim();
  if (!s) return null;
  const id = s.match(/(UC[A-Za-z0-9_-]{22})/);
  if (id) return { youtubeId: id[1] };
  const h = s.match(/(?:youtube\.com\/)?@([A-Za-z0-9._-]{3,100})/);
  if (h) return { handle: `@${h[1]}` };
  if (/^[A-Za-z0-9._-]{3,100}$/.test(s)) return { handle: `@${s}` };
  return null;
}
