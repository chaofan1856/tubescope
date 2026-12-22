/**
 * 每日采集：用 YouTube Data API 刷新收录频道的统计，写入快照、计算 7 天 / 28 天增长，再发现新频道。
 * 被 scripts/worker.ts（采集容器，每天定时）、scripts/collect.ts（命令行）和后台「立即采集」共用。
 * 只用相对路径导入，方便 tsx 直接运行。
 *
 * 断点续跑：每个频道查询后都会更新 lastCheckedAt，任务只处理「今天还没查过」的频道，
 * 所以中断、配额用完后再次运行会接着做，不会重复消耗配额。
 */
import { Prisma } from '@prisma/client';
import { db } from './db';
import { invalidateAll } from './cache';
import { recomputeRanks } from './ranks';
import { MIN_SUBSCRIBERS } from './constants';
import { discover } from './discover';
import { fetchChannelByHandle, fetchChannelsByIds, YtChannel, YtError, ytStats } from './youtube';
import { addDays, collectDay, isoWeek, weekStart } from './week';

type Log = (msg: string) => void;
const REMOVED_NOTE = '采集未返回';
const STALE_MS = 15 * 60_000;
const DAY = 86_400_000;

const GROUP = 10; // 每组 10 个请求（500 个频道）一起拉取、一次写库
const PARALLEL = 5;
const BIG = 1_000_000n; // 配额不够全部刷新时，100 万订阅以上的优先每天刷新
const DISCOVER_RESERVE = 700; // 给发现新频道预留的配额
const HANDLES_PER_DAY = 500;

export const dailyQuota = () => Math.max(100, Number(process.env.YOUTUBE_DAILY_QUOTA) || 10_000);
export const keepDays = () => Math.max(35, Number(process.env.COLLECT_KEEP_DAYS) || 90); // 28 天增长至少要留 35 天

/** 进程被杀、容器重启等导致的「运行中」僵尸任务：心跳超过 15 分钟未更新即标记失败 */
export async function failStaleJobs() {
  await db.collectionJob.updateMany({
    where: { status: 'running', heartbeatAt: { lt: new Date(Date.now() - STALE_MS) } },
    data: { status: 'failed', error: '任务中断（心跳超时），可能是进程被终止或容器重启；下次运行会接着未完成的部分继续', finishedAt: new Date() }
  });
}

/** 当前是否有正在运行的采集任务 */
export async function hasRunningJob() {
  await failStaleJobs();
  return !!(await db.collectionJob.findFirst({ where: { status: 'running' }, select: { id: true } }));
}

/** 今天（太平洋时间）已经用掉的配额 */
export async function usedToday() {
  const r = await db.collectionJob.aggregate({ where: { day: collectDay().day }, _sum: { quotaUsed: true, searchUsed: true } });
  return { quota: r._sum.quotaUsed || 0, search: r._sum.searchUsed || 0 };
}

export class Stopped extends Error {}

/** 今天还没查过的频道。观察池和已下榜的每 7 天复查一次，其余每天 */
function dueWhere(start: Date): Prisma.Sql {
  const weekAgo = new Date(start.getTime() - 6 * DAY);
  return Prisma.sql`"youtubeId" IS NOT NULL AND (
    "lastCheckedAt" IS NULL
    OR ("status" IN ('ACTIVE', 'HIDDEN') AND "lastCheckedAt" < ${start.toISOString()}::timestamp)
    OR ("status" = 'WATCH' AND "lastCheckedAt" < ${weekAgo.toISOString()}::timestamp)
    OR ("status" = 'REMOVED' AND "note" LIKE ${REMOVED_NOTE + '%'} AND "lastCheckedAt" < ${weekAgo.toISOString()}::timestamp)
  ) AND NOT ("status" = 'REMOVED' AND "note" IS DISTINCT FROM NULL AND "note" NOT LIKE ${REMOVED_NOTE + '%'})
    AND NOT ("status" = 'REMOVED' AND "note" IS NULL)`;
}

const zhCountry = new Intl.DisplayNames(['zh-CN'], { type: 'region' });
export async function ensureCountries(codes: (string | null)[], known: Set<string>) {
  const add = [...new Set(codes)].filter((c): c is string => !!c && !known.has(c));
  if (!add.length) return;
  await db.country.createMany({
    data: add.map((code) => {
      let name = code;
      try {
        name = zhCountry.of(code) || code;
      } catch {
        /* 非标准代码：直接用代码 */
      }
      return { code, name, sort: 999 };
    }),
    skipDuplicates: true
  });
  add.forEach((c) => known.add(c));
}

const text = (s: string | null | undefined) => (s ? s.replace(/\u0000/g, '') || null : null);
const row = (id: string, y: YtChannel) => ({
  id,
  title: text(y.title),
  description: text(y.description),
  thumb: y.thumbnailUrl,
  handle: text(y.handle),
  country: y.country,
  lang: y.language,
  published: y.publishedAt,
  hidden: y.hiddenSubscriberCount,
  subs: y.subscriberCount,
  views: y.viewCount,
  videos: y.videoCount
});

/** 批量写入：频道资料与增长、每日快照、本周快照。一次几百个频道，三条 SQL 在同一个事务里 */
export async function writeStats(list: { id: string; yt: YtChannel }[], day: Date, now: Date) {
  if (!list.length) return;
  const json = JSON.stringify(list.map((x) => row(x.id, x.yt)));
  const d = day.toISOString().slice(0, 10);
  const ts = now.toISOString();
  const week = isoWeek(day).key;
  const ws = weekStart(day).toISOString().slice(0, 10);
  const free = (field: string, value: Prisma.Sql, column: Prisma.Sql) => Prisma.sql`CASE WHEN ${field} = ANY(c."lockedFields") THEN ${column} ELSE ${value} END`;
  await db.$transaction([
    // 增长 = 今天 − 7 天前。配额不够、几天才轮到一次的频道允许用 7～10 天前（28～32 天前）最近的一条
    db.$executeRaw`
      UPDATE "Channel" c SET
        "status" = CASE
          WHEN c."status" = 'HIDDEN' THEN c."status"
          WHEN n.subs IS NULL THEN CASE WHEN c."status" = 'REMOVED' THEN 'WATCH'::"ChannelStatus" ELSE c."status" END
          WHEN n.subs >= ${MIN_SUBSCRIBERS} THEN 'ACTIVE'::"ChannelStatus" ELSE 'WATCH'::"ChannelStatus" END,
        "note" = CASE WHEN c."status" = 'REMOVED' THEN NULL ELSE c."note" END,
        "title" = ${free('title', Prisma.sql`COALESCE(n.title, c."title")`, Prisma.sql`c."title"`)},
        "description" = ${free('description', Prisma.sql`COALESCE(n.description, c."description")`, Prisma.sql`c."description"`)},
        "thumbnailUrl" = ${free('thumbnailUrl', Prisma.sql`COALESCE(n.thumb, c."thumbnailUrl")`, Prisma.sql`c."thumbnailUrl"`)},
        "handle" = ${free('handle', Prisma.sql`COALESCE(n.handle, c."handle")`, Prisma.sql`c."handle"`)},
        "publishedAt" = ${free('publishedAt', Prisma.sql`COALESCE(n.published AT TIME ZONE 'UTC', c."publishedAt")`, Prisma.sql`c."publishedAt"`)},
        -- 国家、语言只在为空时补齐，不覆盖人工设置
        "countryCode" = ${free('countryCode', Prisma.sql`COALESCE(c."countryCode", n.country)`, Prisma.sql`c."countryCode"`)},
        "language" = ${free('language', Prisma.sql`COALESCE(c."language", n.lang)`, Prisma.sql`c."language"`)},
        -- 中国大陆 / 港澳台的频道自动标为中文博主（只会打开，不会自动取消）
        "isChinese" = ${free('isChinese', Prisma.sql`c."isChinese" OR COALESCE(n.country IN ('CN', 'TW', 'HK', 'MO'), false)`, Prisma.sql`c."isChinese"`)},
        "hiddenSubscriberCount" = n.hidden,
        "subscriberCount" = ${free('subscriberCount', Prisma.sql`n.subs`, Prisma.sql`c."subscriberCount"`)},
        "viewCount" = ${free('viewCount', Prisma.sql`n.views`, Prisma.sql`c."viewCount"`)},
        "videoCount" = n.videos,
        "weeklySubGrowth" = n.subs - n.s7,
        "weeklyGrowthRate" = CASE WHEN n.s7 > 0 THEN (n.subs - n.s7)::float8 / n.s7 END,
        "weeklyViewGrowth" = n.views - n.v7,
        "fourWeekSubGrowth" = n.subs - n.s28,
        "recentVideos" = CASE WHEN n.c28 IS NOT NULL AND n.videos IS NOT NULL THEN GREATEST(0, n.videos - n.c28) END,
        "lastSyncedAt" = ${ts}::timestamp,
        "lastCheckedAt" = ${ts}::timestamp,
        "updatedAt" = ${ts}::timestamp
      FROM (
        SELECT x.*, a."subscriberCount" AS s7, a."viewCount" AS v7, b."subscriberCount" AS s28, b."videoCount" AS c28
        FROM jsonb_to_recordset(${json}::jsonb) AS x(id text, title text, description text, thumb text, handle text, country text, lang text, published timestamptz, hidden boolean, subs bigint, views bigint, videos int)
        LEFT JOIN LATERAL (SELECT * FROM "ChannelDaily" p WHERE p."channelId" = x.id AND p."day" BETWEEN ${d}::date - 10 AND ${d}::date - 7 ORDER BY p."day" DESC LIMIT 1) a ON true
        LEFT JOIN LATERAL (SELECT * FROM "ChannelDaily" p WHERE p."channelId" = x.id AND p."day" BETWEEN ${d}::date - 32 AND ${d}::date - 28 ORDER BY p."day" DESC LIMIT 1) b ON true
      ) n
      -- 采集期间被管理员下榜的频道不能被改回上榜
      WHERE c."id" = n.id AND NOT (c."status" = 'REMOVED' AND COALESCE(c."note", '') NOT LIKE ${REMOVED_NOTE + '%'})`,
    db.$executeRaw`
      INSERT INTO "ChannelDaily" ("channelId", "day", "subscriberCount", "viewCount", "videoCount")
      SELECT x.id, ${d}::date, x.subs, x.views, x.videos FROM jsonb_to_recordset(${json}::jsonb) AS x(id text, subs bigint, views bigint, videos int) JOIN "Channel" c ON c.id = x.id
      ON CONFLICT ("channelId", "day") DO UPDATE SET "subscriberCount" = EXCLUDED."subscriberCount", "viewCount" = EXCLUDED."viewCount", "videoCount" = EXCLUDED."videoCount"`,
    // 周快照保存本周最近一次的数值，长期保留，走势图用
    db.$executeRaw`
      INSERT INTO "ChannelSnapshot" ("channelId", "week", "weekStart", "subscriberCount", "viewCount", "videoCount")
      SELECT x.id, ${week}, ${ws}::date, x.subs, x.views, x.videos FROM jsonb_to_recordset(${json}::jsonb) AS x(id text, subs bigint, views bigint, videos int) JOIN "Channel" c ON c.id = x.id
      ON CONFLICT ("channelId", "week") DO UPDATE SET "subscriberCount" = EXCLUDED."subscriberCount", "viewCount" = EXCLUDED."viewCount", "videoCount" = EXCLUDED."videoCount"`
  ]);
}

/** 逐批并发执行，保持顺序 */
export async function pool<T, R>(items: T[], n: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (i < items.length) {
        const k = i++;
        out[k] = await fn(items[k]);
      }
    })
  );
  return out;
}

const chunk = <T,>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));

export async function runCollect(opts: { trigger?: 'schedule' | 'manual'; log?: Log; shouldStop?: () => boolean } = {}) {
  const log: Log = opts.log || ((m) => console.log(`[collect] ${m}`));
  const key = process.env.YOUTUBE_API_KEY;
  const today = collectDay();
  const week = isoWeek(today.day).key;

  await failStaleJobs();
  const before = await usedToday();
  let job: { id: string };
  try {
    // 数据库部分唯一索引保证同一时间只有一条 running 任务，避免定时与手动触发同时运行
    job = await db.collectionJob.create({ data: { week, day: today.day, trigger: opts.trigger || 'schedule' } });
  } catch (e: any) {
    if (e?.code === 'P2002') throw new Error('已有采集任务在运行');
    throw e;
  }

  const limit = dailyQuota() - before.quota;
  const st = { quota: 0, search: 0, updated: 0, added: 0, failed: 0 };
  let left = 0; // 配额不够、留到明天的频道数
  let exhausted = false;
  let lastError = '';
  const notes: string[] = [];
  let retries = ytStats.retries;
  const beat = async (total?: number) => {
    // 自动重试也消耗配额
    st.quota += ytStats.retries - retries;
    retries = ytStats.retries;
    await db.collectionJob.update({
      where: { id: job.id },
      data: { heartbeatAt: new Date(), channelsUpdated: st.updated, channelsAdded: st.added, quotaUsed: st.quota, searchUsed: st.search, ...(total !== undefined ? { channelsTotal: total } : {}) }
    });
    if (opts.shouldStop?.()) throw new Stopped('任务被停止（服务重启或更新），重启后会接着未完成的部分继续');
    if (collectDay().key !== today.key) throw new Stopped('任务被停止（已跨到新的一天，配额重新计算），剩余部分由下一次采集继续');
  };

  try {
    if (!key) throw new Error('未配置 YOUTUBE_API_KEY');
    const known = new Set((await db.country.findMany({ select: { code: true } })).map((c) => c.code));

    // 1. 用 handle 补齐缺少 youtubeId 的频道（手工录入、样例数据）；找不到的 7 天后再试
    const noId = await db.channel.findMany({
      where: { youtubeId: null, handle: { not: null }, status: { not: 'REMOVED' }, OR: [{ lastCheckedAt: null }, { lastCheckedAt: { lt: new Date(today.start.getTime() - 6 * DAY) } }] },
      select: { id: true, handle: true },
      take: HANDLES_PER_DAY
    });
    for (let k = 0; k < noId.length && st.quota < limit; k++) {
      const c = noId[k];
      if (k % 20 === 0) await beat();
      try {
        st.quota += 1;
        const yt = await fetchChannelByHandle(c.handle!, key, 2);
        const dup = yt && (await db.channel.findUnique({ where: { youtubeId: yt.youtubeId }, select: { id: true } }));
        if (!yt || dup) {
          log(yt ? `handle ${c.handle} 与已有频道重复，已下榜` : `handle 未找到：${c.handle}`);
          // 重复的手工记录下榜，避免同一个频道在榜单里出现两次
          await db.channel.update({ where: { id: c.id }, data: { lastCheckedAt: new Date(), ...(dup ? { status: 'REMOVED' as const, note: `与已有频道重复（${dup.id}）` } : {}) } });
          continue;
        }
        await db.channel.update({ where: { id: c.id }, data: { youtubeId: yt.youtubeId, lastCheckedAt: null } });
      } catch (e: any) {
        if (e instanceof YtError && e.quota) {
          exhausted = true;
          break;
        }
        if (e instanceof YtError && e.fatal) throw e;
        log(`解析 ${c.handle} 失败：${e.message}`);
      }
    }

    // 2. 刷新统计。顺序：从未采集 → 100 万以上 → 其余按最久没更新；配额不够时自然变成几天轮一遍
    const discoverOn = process.env.COLLECT_DISCOVER !== '0';
    const due = dueWhere(today.start);
    const [{ n: dueTotal }] = await db.$queryRaw<{ n: number }[]>`SELECT count(*)::int AS n FROM "Channel" WHERE ${due}`;
    const reserve = discoverOn && dailyQuota() > DISCOVER_RESERVE * 2 ? DISCOVER_RESERVE : 0;
    const calls = exhausted ? 0 : Math.max(0, limit - st.quota - reserve);
    const todo = await db.$queryRaw<{ id: string; yid: string; status: string }[]>`
      SELECT "id", "youtubeId" AS yid, "status"::text AS status FROM "Channel" WHERE ${due}
      ORDER BY ("lastCheckedAt" IS NULL) DESC, ("subscriberCount" >= ${BIG}) DESC NULLS LAST, "lastCheckedAt" ASC LIMIT ${calls * 50}`;
    left = dueTotal - todo.length;
    await beat(todo.length);
    log(`今天待刷新 ${dueTotal} 个频道，本次处理 ${todo.length} 个（今天已用配额 ${before.quota}）`);

    let done = 0;
    for (const group of chunk(todo, GROUP * 50)) {
      if (exhausted) break;
      const now = new Date();
      const got = await pool(chunk(group, 50), PARALLEL, async (b) => {
        if (exhausted) return { b, items: null };
        st.quota += 1;
        try {
          const items = await fetchChannelsByIds(b.map((x) => x.yid), key, 3);
          // 一批频道同时消失几乎不可能，更像接口异常：按失败处理，避免误下榜
          // （复查早已下榜的频道时，整批查不到是正常的）
          if (!items.length && b.filter((x) => x.status !== 'REMOVED').length >= 5) throw new YtError('接口返回空结果', 0, 'empty');
          return { b, items };
        } catch (e: any) {
          if (e instanceof YtError && e.quota) {
            exhausted = true;
            return { b, items: null };
          }
          if (e instanceof YtError && e.fatal) throw e;
          log(`一批 ${b.length} 个频道失败：${e.message}`);
          st.failed += b.length;
          lastError = e.message;
          return { b, items: null };
        }
      });
      const rows: { id: string; yt: YtChannel }[] = [];
      const gone: string[] = [];
      for (const { b, items } of got) {
        if (!items) continue;
        done += b.length;
        const by = new Map(items.map((x) => [x.youtubeId, x]));
        for (const c of b) {
          const yt = by.get(c.yid);
          if (yt) rows.push({ id: c.id, yt });
          else gone.push(c.id);
        }
      }
      // 整组请求全部失败：接口或网络故障，停下来稍后重试，不再逐批消耗配额
      if (!exhausted && got.every((g) => !g.items)) throw new Error(`YouTube 接口连续失败，已停止：${lastError}`);
      await ensureCountries(rows.map((r) => r.yt.country), known);
      await writeStats(rows, today.day, now);
      if (gone.length) {
        // 接口不再返回：频道被删除或封禁。之后每 7 天复查，重新出现时自动恢复
        await db.channel.updateMany({ where: { id: { in: gone }, status: { in: ['ACTIVE', 'WATCH'] } }, data: { status: 'REMOVED', weeklySubGrowth: null, weeklyGrowthRate: null, fourWeekSubGrowth: null, weeklyViewGrowth: null, recentVideos: null, note: `${REMOVED_NOTE}（${today.key}），可能已删除或封禁` } });
        await db.channel.updateMany({ where: { id: { in: gone } }, data: { lastCheckedAt: now } });
      }
      st.updated += rows.length;
      await beat();
    }
    if (exhausted) left += todo.length - done - st.failed;

    // 3. 发现新频道，每天一次
    if (discoverOn && !exhausted) {
      try {
        const r = await discover({ key, today: today.key, day: today.day, budget: limit - st.quota, searchBudget: 95 - before.search, st, known, beat, log });
        if (r.exhausted) notes.push('发现新频道时配额用完，明天继续');
      } catch (e: any) {
        if (e instanceof Stopped) throw e;
        log(`发现新频道失败：${e.message}`);
        notes.push(`发现新频道失败：${e.message}`);
      }
    }

    // 4. 收尾：太久没有更新的增长不再当作本周增长展示；重算全球排名（只写有变化的行）；清理过期的每日快照
    await db.$executeRaw`
      UPDATE "Channel" SET "weeklySubGrowth" = NULL, "weeklyGrowthRate" = NULL, "fourWeekSubGrowth" = NULL, "weeklyViewGrowth" = NULL, "recentVideos" = NULL
      WHERE "status" = 'ACTIVE' AND "lastSyncedAt" < ${new Date(today.start.getTime() - 7 * DAY).toISOString()}::timestamp
        AND ("weeklySubGrowth" IS NOT NULL OR "fourWeekSubGrowth" IS NOT NULL OR "weeklyViewGrowth" IS NOT NULL OR "recentVideos" IS NOT NULL)`;
    await recomputeRanks();
    await db.channelDaily.deleteMany({ where: { day: { lt: addDays(today.day, -keepDays()) } } });

    if (st.failed) notes.unshift(`${st.failed} 个频道请求失败，明天优先重试`);
    if (left > 0) notes.unshift(`今天配额不够，剩余 ${left} 个频道明天继续`);
    await db.collectionJob.update({
      where: { id: job.id },
      data: {
        status: notes.length ? 'partial' : 'success',
        error: notes.join('；') || null,
        channelsUpdated: st.updated,
        channelsAdded: st.added,
        quotaUsed: st.quota,
        searchUsed: st.search,
        finishedAt: new Date()
      }
    });
    invalidateAll();
    log(`完成：更新 ${st.updated}，新增 ${st.added}，配额 ${st.quota}，搜索 ${st.search} 次${notes.length ? `；${notes.join('；')}` : ''}`);
    return { jobId: job.id, ...st, left };
  } catch (e: any) {
    await db.collectionJob.update({
      where: { id: job.id },
      data: { status: 'failed', error: String(e.message || e).slice(0, 1000), channelsUpdated: st.updated, channelsAdded: st.added, quotaUsed: st.quota, searchUsed: st.search, finishedAt: new Date() }
    });
    invalidateAll();
    log(`失败：${e.message}`);
    throw e;
  }
}
