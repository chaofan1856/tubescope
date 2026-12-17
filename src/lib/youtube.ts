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
    topics: (item.topicDetails?.topicCategories || []).map((u: string) => decodeURIComponent(u.split('/').pop() || ''))
  };
}

async function call(params: Record<string, string>, key: string) {
  const url = `${API}/channels?${new URLSearchParams({ ...params, key })}`;
  const r = await fetch(url, { cache: 'no-store' });
  const j = await r.json();
  if (!r.ok) throw new Error(j?.error?.message || `YouTube API ${r.status}`);
  return (j.items || []).map(map) as YtChannel[];
}

export async function fetchChannelsByIds(ids: string[], key: string) {
  if (!ids.length) return [];
  return call({ part: 'snippet,statistics,topicDetails', id: ids.slice(0, 50).join(','), maxResults: '50' }, key);
}

export async function fetchChannelByHandle(handle: string, key: string) {
  const h = handle.startsWith('@') ? handle : `@${handle}`;
  const r = await call({ part: 'snippet,statistics,topicDetails', forHandle: h }, key);
  return r[0] || null;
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
