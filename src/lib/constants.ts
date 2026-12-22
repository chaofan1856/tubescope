export const PAGE_SIZE = 100; // 列表首屏和每次滚动加载的条数
export const MAX_ROWS = 1000; // 列表一次最多展示 1,000 条（滚动分批加载）
export const MIN_SUBSCRIBERS = 50_000;

export const AI_SUBCATEGORIES = ['AI 资讯', '工具测评', '编程与开发', '论文解读', 'AI 绘画/视频教程', 'AI 副业', '播客访谈'];

// 中文博主专题按地区细分（other = 其他国家/未知）
export const CHINESE_REGIONS = ['CN', 'TW', 'HK', 'MY', 'SG', 'other'];

export const SUB_RANGES: { key: string; label: string; min?: number; max?: number }[] = [
  { key: '', label: '不限' },
  { key: '50k', label: '5万–10万', min: 50_000, max: 100_000 },
  { key: '100k', label: '10万–100万', min: 100_000, max: 1_000_000 },
  { key: '1m', label: '100万+', min: 1_000_000 },
  { key: '10m', label: '1000万+', min: 10_000_000 },
  { key: '100m', label: '1亿+', min: 100_000_000 }
];

export const SORTS: { key: string; label: string }[] = [
  { key: 'subs', label: '订阅数' },
  { key: 'growth', label: '周增长' },
  { key: 'rate', label: '周增长率' },
  { key: 'growth4', label: '4 周增长' },
  { key: 'views', label: '总播放' },
  { key: 'decline', label: '掉粉' }
];

export const LANGUAGES: { key: string; label: string }[] = [
  { key: 'en', label: '英语' },
  { key: 'hi', label: '印地语' },
  { key: 'es', label: '西班牙语' },
  { key: 'pt', label: '葡萄牙语' },
  { key: 'ko', label: '韩语' },
  { key: 'ja', label: '日语' },
  { key: 'id', label: '印尼语' },
  { key: 'zh', label: '中文' }
];

export const AVATAR_COLORS = ['#FF5A36', '#2438E8', '#0E9F9A', '#7C4DDB', '#E08A00', '#D6246E', '#12A150', '#0B84C6', '#4F5BD5', '#C2361A'];

export function avatarColor(seed: string) {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}
