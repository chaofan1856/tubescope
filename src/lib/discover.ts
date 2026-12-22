/**
 * 发现新频道：
 * 1. 各地区热门视频榜（videos.list chart=mostPopular，每页 1 单位配额）背后的频道；
 * 2. 搜索（search.list 有单独的额度，默认每天 100 次）：18 种语言 × 14 个主题轮换，约 3 天一轮。
 * 满 5 万订阅直接收录，2 万～5 万放观察池（每 7 天复查，涨到 5 万自动上榜），其余忽略。
 */
import { randomUUID } from 'crypto';
import { db } from './db';
import { MIN_SUBSCRIBERS } from './constants';
import { ensureCountries, pool, writeStats } from './collector';
import { fetchChannelsByIds, YtChannel, YtError, ytGet } from './youtube';

const WATCH_MIN = 20_000;
const CHART_PAGES = 4; // 每个地区最多 200 条热门视频
const STATE_KEY = 'collect:discover';

const TERMS: Record<string, string[]> = {
  // 主题顺序一致：音乐 游戏 娱乐 喜剧 教育 科技 AI 体育 新闻 美食 旅行 美妆 儿童 汽车
  en: ['music', 'gaming', 'entertainment', 'comedy', 'education', 'technology', 'AI tools', 'sports', 'news', 'cooking', 'travel vlog', 'makeup', 'kids', 'cars'],
  zh: ['音乐', '游戏', '综艺', '搞笑', '知识', '科技', 'AI 工具', '体育', '新闻', '美食', '旅行', '美妆', '儿童', '汽车'],
  hi: ['संगीत', 'गेमिंग', 'मनोरंजन', 'कॉमेडी', 'शिक्षा', 'टेक्नोलॉजी', 'AI टूल', 'क्रिकेट', 'समाचार', 'रेसिपी', 'यात्रा व्लॉग', 'मेकअप', 'बच्चों की कहानी', 'कार'],
  es: ['música', 'videojuegos', 'entretenimiento', 'comedia', 'educación', 'tecnología', 'inteligencia artificial', 'fútbol', 'noticias', 'recetas', 'viajes', 'maquillaje', 'canciones infantiles', 'coches'],
  ar: ['موسيقى', 'ألعاب', 'ترفيه', 'كوميديا', 'تعليم', 'تقنية', 'الذكاء الاصطناعي', 'كرة القدم', 'أخبار', 'وصفات', 'سفر', 'مكياج', 'أطفال', 'سيارات'],
  fr: ['musique', 'jeux vidéo', 'divertissement', 'humour', 'éducation', 'technologie', 'intelligence artificielle', 'football', 'actualités', 'recettes', 'voyage', 'maquillage', 'comptines', 'voitures'],
  bn: ['গান', 'গেমিং', 'বিনোদন', 'কমেডি', 'শিক্ষা', 'প্রযুক্তি', 'এআই', 'ক্রিকেট', 'খবর', 'রান্না', 'ভ্রমণ', 'মেকআপ', 'শিশুদের গল্প', 'গাড়ি'],
  pt: ['música', 'jogos', 'entretenimento', 'comédia', 'educação', 'tecnologia', 'inteligência artificial', 'futebol', 'notícias', 'receitas', 'viagem', 'maquiagem', 'música infantil', 'carros'],
  ru: ['музыка', 'игры', 'развлечения', 'юмор', 'образование', 'технологии', 'нейросети', 'футбол', 'новости', 'рецепты', 'путешествия', 'макияж', 'детские песни', 'автомобили'],
  id: ['musik', 'game', 'hiburan', 'komedi', 'pendidikan', 'teknologi', 'kecerdasan buatan', 'sepak bola', 'berita', 'resep', 'jalan-jalan', 'tutorial makeup', 'lagu anak', 'mobil'],
  ja: ['音楽', 'ゲーム実況', 'エンタメ', 'お笑い', '教育', 'テクノロジー', 'AI ツール', 'スポーツ', 'ニュース', '料理', '旅行', 'メイク', '子供向け', '車'],
  ko: ['음악', '게임', '예능', '코미디', '교육', '테크', 'AI 도구', '스포츠', '뉴스', '요리', '여행', '메이크업', '어린이', '자동차'],
  de: ['Musik', 'Gaming', 'Unterhaltung', 'Comedy', 'Bildung', 'Technik', 'künstliche Intelligenz', 'Fußball', 'Nachrichten', 'Rezepte', 'Reisen', 'Schminken', 'Kinderlieder', 'Autos'],
  it: ['musica', 'videogiochi', 'intrattenimento', 'comicità', 'istruzione', 'tecnologia', 'intelligenza artificiale', 'calcio', 'notizie', 'ricette', 'viaggi', 'trucco', 'canzoni per bambini', 'auto'],
  tr: ['müzik', 'oyun', 'eğlence', 'komedi', 'eğitim', 'teknoloji', 'yapay zeka', 'futbol', 'haberler', 'yemek tarifi', 'gezi', 'makyaj', 'çocuk şarkıları', 'araba'],
  vi: ['âm nhạc', 'trò chơi', 'giải trí', 'hài', 'giáo dục', 'công nghệ', 'trí tuệ nhân tạo', 'bóng đá', 'tin tức', 'nấu ăn', 'du lịch', 'trang điểm', 'thiếu nhi', 'ô tô'],
  th: ['เพลง', 'เกม', 'บันเทิง', 'ตลก', 'การศึกษา', 'เทคโนโลยี', 'ปัญญาประดิษฐ์', 'ฟุตบอล', 'ข่าว', 'ทำอาหาร', 'ท่องเที่ยว', 'แต่งหน้า', 'การ์ตูนเด็ก', 'รถยนต์'],
  pl: ['muzyka', 'gry', 'rozrywka', 'komedia', 'edukacja', 'technologia', 'sztuczna inteligencja', 'piłka nożna', 'wiadomości', 'przepisy', 'podróże', 'makijaż', 'piosenki dla dzieci', 'samochody']
};
// 先主题后语言，每天的 95 次搜索覆盖尽量多的语言
export const QUERIES = TERMS.en.flatMap((_, i) => Object.entries(TERMS).map(([lang, t]) => ({ lang, q: t[i] })));

/* ---------- 自动分类 ---------- */
const VIDEO_CATEGORY: Record<string, string> = {
  1: 'film-animation', 2: 'autos', 10: 'music', 15: 'pets-animals', 17: 'sports', 19: 'travel-events', 20: 'gaming', 22: 'people-blogs', 23: 'comedy',
  24: 'entertainment', 25: 'news-politics', 26: 'howto-style', 27: 'education', 28: 'science-tech', 29: 'nonprofits'
};
// YouTube 给频道标的主题（维基百科词条名）。从具体到宽泛，先匹配到的优先
const TOPIC_RULES: [RegExp, string][] = [
  [/video_game|action_game|role-playing|strategy_game|puzzle|racing_video|sports_game|casual_game|music_video_game|simulation_video/i, 'gaming'],
  [/christian_music/i, 'music-devotional'],
  [/music|jazz|reggae|rhythm_and_blues|soul/i, 'music'],
  [/sport|football|basketball|baseball|boxing|cricket|golf|hockey|wrestling|tennis|volleyball|martial_arts/i, 'sports'],
  [/^pet$/i, 'pets-animals'],
  [/vehicle/i, 'autos'],
  [/tourism/i, 'travel-events'],
  [/politics|military/i, 'news-politics'],
  [/religion/i, 'religion'],
  [/technology/i, 'science-tech'],
  [/humou?r/i, 'comedy'],
  [/^film$/i, 'film-animation'],
  [/knowledge/i, 'education'],
  [/fashion|physical_attractiveness|food|hobby|fitness/i, 'howto-style'],
  [/television|entertainment|performing_arts/i, 'entertainment'],
  [/lifestyle|society|health|business/i, 'people-blogs']
];
export function guessCategory(topics: string[], videoCategory?: string): string | null {
  if (videoCategory && VIDEO_CATEGORY[videoCategory]) return VIDEO_CATEGORY[videoCategory];
  for (const [re, slug] of TOPIC_RULES) if (topics.some((t) => re.test(t))) return slug;
  return null;
}

type Stats = { quota: number; search: number; updated: number; added: number; failed: number };
type Opts = {
  key: string;
  today: string;
  day: Date;
  budget: number;
  searchBudget: number;
  st: Stats;
  known: Set<string>;
  beat: () => Promise<void>;
  log: (m: string) => void;
};
type State = { chartsDay?: string; cursor?: number };

export async function discover(o: Opts): Promise<{ exhausted: boolean }> {
  const { key, st, log } = o;
  const saved = ((await db.setting.findUnique({ where: { key: STATE_KEY } }))?.value || {}) as State;
  const state: State = { ...saved };
  const save = () => db.setting.upsert({ where: { key: STATE_KEY }, create: { key: STATE_KEY, value: state }, update: { value: state } });
  const startQuota = st.quota;
  const room = () => o.budget - (st.quota - startQuota);
  // 频道 ID → 线索（视频分类、语言）
  const found = new Map<string, { cat?: string; lang?: string }>();
  let exhausted = false;
  const onError = (e: any, what: string) => {
    if (e instanceof YtError && e.quota) return void (exhausted = true);
    if (e instanceof YtError && /API key/i.test(e.message)) throw e;
    log(`${what}：${e.message}`); // 个别地区没有热门榜，忽略
  };

  /** 候选频道去掉已收录的，查资料后入库 */
  const flush = async () => {
    const ids = [...found.keys()];
    const have = new Set<string>();
    for (let i = 0; i < ids.length; i += 1000) {
      const rows = await db.channel.findMany({ where: { youtubeId: { in: ids.slice(i, i + 1000) } }, select: { youtubeId: true } });
      rows.forEach((r) => have.add(r.youtubeId!));
    }
    // 管理员彻底删除过的频道（操作日志里有记录）不再自动收录
    for (let i = 0; i < ids.length; i += 1000) {
      const rows = await db.$queryRaw<{ y: string }[]>`
        SELECT "before"->>'youtubeId' AS y FROM "AuditLog" WHERE "entity" = 'channel' AND "action" = 'delete' AND "before"->>'youtubeId' = ANY(${ids.slice(i, i + 1000)})`;
      rows.forEach((r) => have.add(r.y));
    }
    const fresh = ids.filter((id) => !have.has(id));
    const cats = new Map((await db.category.findMany({ select: { id: true, slug: true } })).map((c) => [c.slug, c.id]));
    let checked = 0;
    for (let i = 0; i < fresh.length && room() > 0; i += 50) {
      st.quota += 1;
      let items: YtChannel[];
      try {
        items = await fetchChannelsByIds(fresh.slice(i, i + 50), key, 3);
      } catch (e: any) {
        onError(e, '查询新频道失败');
        if (exhausted) break;
        continue;
      }
      checked += items.length;
      let ok = items.filter((c) => c.title && c.subscriberCount !== null && c.subscriberCount >= WATCH_MIN);
      // 手工录入、还没有频道 ID 的同名 handle：补上 ID，不重复建档（下次刷新时更新数据）
      const handles = ok.map((c) => c.handle?.toLowerCase()).filter((h): h is string => !!h);
      if (handles.length) {
        const manual = await db.$queryRaw<{ id: string; h: string }[]>`SELECT id, lower("handle") AS h FROM "Channel" WHERE "youtubeId" IS NULL AND lower("handle") = ANY(${handles})`;
        const byHandle = new Map(manual.map((m) => [m.h, m.id]));
        for (const c of ok) {
          const id = c.handle && byHandle.get(c.handle.toLowerCase());
          if (id) await db.channel.updateMany({ where: { id, youtubeId: null }, data: { youtubeId: c.youtubeId, lastCheckedAt: null } });
        }
        ok = ok.filter((c) => !c.handle || !byHandle.has(c.handle.toLowerCase()));
      }
      if (ok.length) {
        await ensureCountries(ok.map((c) => c.country), o.known);
        const list = ok.map((yt) => ({ id: randomUUID(), yt }));
        await db.channel.createMany({
          data: list.map(({ id, yt }) => {
            const hint = found.get(yt.youtubeId);
            return {
              id,
              youtubeId: yt.youtubeId,
              title: yt.title,
              status: yt.subscriberCount! >= MIN_SUBSCRIBERS ? ('ACTIVE' as const) : ('WATCH' as const),
              source: 'discover',
              language: yt.language || hint?.lang || null,
              categoryId: cats.get(guessCategory(yt.topics, hint?.cat) || '') ?? null
            };
          }),
          skipDuplicates: true
        });
        // 只处理真正插入的（极少数可能刚被手工录入）
        const inserted = new Set((await db.channel.findMany({ where: { id: { in: list.map((x) => x.id) } }, select: { id: true } })).map((r) => r.id));
        const rows = list.filter((x) => inserted.has(x.id));
        await writeStats(rows, o.day, new Date());
        st.added += rows.length;
      }
      await o.beat();
    }
    log(`候选 ${ids.length} 个，未收录 ${fresh.length} 个，查询 ${checked} 个，累计新增 ${st.added} 个`);
    found.clear();
  };

  // 1. 热门榜，每天一次
  if (state.chartsDay !== o.today) {
    let regions: string[] = [];
    st.quota += 1;
    try {
      regions = ((await ytGet('i18nRegions', { part: 'id' }, key, 3)).items || []).map((x: any) => x.id);
    } catch (e: any) {
      onError(e, '获取地区列表失败');
    }
    let n = 0;
    await pool(regions, 5, async (region) => {
      let pageToken = '';
      for (let p = 0; p < CHART_PAGES && !exhausted && room() > 60; p++) {
        st.quota += 1;
        try {
          const j = await ytGet('videos', { part: 'snippet', chart: 'mostPopular', regionCode: region, maxResults: '50', ...(pageToken ? { pageToken } : {}) }, key, 2);
          for (const v of j.items || []) {
            const s = v.snippet || {};
            if (s.channelId && !found.has(s.channelId)) found.set(s.channelId, { cat: s.categoryId, lang: s.defaultAudioLanguage?.split('-')[0].toLowerCase() });
          }
          pageToken = j.nextPageToken || '';
          if (!pageToken) break;
        } catch (e: any) {
          onError(e, `${region} 热门榜失败`);
          break;
        }
      }
      if (++n % 20 === 0) await o.beat();
    });
    await flush();
    if (regions.length && !exhausted) {
      state.chartsDay = o.today;
      await save();
    }
  }

  // 2. 搜索，接着上次的位置轮换
  if (!exhausted && o.searchBudget > 0) {
    let cursor = state.cursor || 0;
    const since = new Date(Date.now() - 60 * 86_400_000).toISOString();
    for (let k = 0; k < o.searchBudget && !exhausted; k++) {
      const { lang, q } = QUERIES[cursor % QUERIES.length];
      // 每轮换一种排序，避免总是同一批频道
      const order = Math.floor(cursor / QUERIES.length) % 2 ? 'relevance' : 'viewCount';
      st.search += 1;
      try {
        const j = await ytGet('search', { part: 'snippet', type: 'video', q, relevanceLanguage: lang, order, publishedAfter: since, maxResults: '50' }, key, 0);
        for (const v of j.items || []) if (v.snippet?.channelId && !found.has(v.snippet.channelId)) found.set(v.snippet.channelId, {});
        cursor++;
      } catch (e: any) {
        if (e instanceof YtError && e.quota) {
          // 搜索额度单独计算，用完不影响后面查询频道资料
          log('今天的搜索额度已用完');
          break;
        }
        onError(e, `搜索「${q}」失败`);
        cursor++;
      }
      if (k % 10 === 0) await o.beat();
    }
    state.cursor = cursor % (QUERIES.length * 2);
    await save();
    await flush();
  }
  return { exhausted };
}

