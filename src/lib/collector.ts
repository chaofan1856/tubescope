/**
 * 每周采集：用 YouTube Data API 刷新所有收录频道的统计，写入本周快照并计算增长。
 * 被 scripts/collect.ts（GitHub Actions 定时）和后台「采集任务 → 立即运行」共用。
 * 只用相对路径导入，方便 tsx 直接运行。
 */
import { db } from './db';
import { invalidateAll } from './cache';
import { MIN_SUBSCRIBERS } from './constants';
import { fetchChannelByHandle, fetchChannelsByIds, YtChannel } from './youtube';
import { addDays, isoWeek, weekStart } from './week';

type Log = (msg: string) => void;
const REMOVED_NOTE = '采集未返回';

const STALE_MS = 15 * 60_000;

/** 进程被杀、容器重启等导致的「运行中」僵尸任务：心跳超过 15 分钟未更新即标记失败 */
export async function failStaleJobs() {
  await db.collectionJob.updateMany({
    where: { status: 'running', heartbeatAt: { lt: new Date(Date.now() - STALE_MS) } },
    data: { status: 'failed', error: '任务中断（心跳超时），可能是进程被终止或容器重启', finishedAt: new Date() }
  });
}

/** 当前是否有正在运行的采集任务 */
export async function hasRunningJob() {
  await failStaleJobs();
  return !!(await db.collectionJob.findFirst({ where: { status: 'running' }, select: { id: true } }));
}

export async function runCollect(opts: { trigger?: 'schedule' | 'manual'; log?: Log } = {}) {
  const log: Log = opts.log || ((m) => console.log(`[collect] ${m}`));
  const key = process.env.YOUTUBE_API_KEY;
  const now = new Date();
  const week = isoWeek(now).key;
  const ws = weekStart(now);

  await failStaleJobs();
  let job;
  try {
    // 数据库部分唯一索引保证同一时间只有一条 running 任务，避免 GitHub Actions 与手动触发同时运行
    job = await db.collectionJob.create({ data: { week, trigger: opts.trigger || 'schedule' } });
  } catch (e: any) {
    if (e?.code === 'P2002') throw new Error('已有采集任务在运行');
    throw e;
  }
  let quota = 0;
  let updated = 0;
  let failedBatches = 0;
  let failedChannels = 0;

  try {
    if (!key) throw new Error('未配置 YOUTUBE_API_KEY');
    const knownCountries = new Set((await db.country.findMany({ select: { code: true } })).map((c) => c.code));

    // 1. 用 handle 补齐缺少 youtubeId 的频道（手工录入、样例数据）
    const noId = await db.channel.findMany({ where: { youtubeId: null, handle: { not: null }, status: { not: 'REMOVED' } }, select: { id: true, handle: true } });
    for (let k = 0; k < noId.length; k++) {
      const c = noId[k];
      // 每 20 个更新一次心跳，避免长时间解析被误判为僵尸任务
      if (k % 20 === 0) await db.collectionJob.update({ where: { id: job.id }, data: { heartbeatAt: new Date(), quotaUsed: quota } });
      try {
        quota += 1;
        const yt = await fetchChannelByHandle(c.handle!, key);
        if (!yt) {
          log(`handle 未找到：${c.handle}`);
          continue;
        }
        const dup = await db.channel.findUnique({ where: { youtubeId: yt.youtubeId } });
        if (dup) {
          log(`handle ${c.handle} 与已有频道重复，跳过`);
          continue;
        }
        await db.channel.update({ where: { id: c.id }, data: { youtubeId: yt.youtubeId } });
      } catch (e: any) {
        log(`解析 ${c.handle} 失败：${e.message}`);
        // 配额用完：后面的请求都会失败，直接结束任务
        if (/quota/i.test(e.message)) throw e;
      }
    }

    // 2. 分批拉取统计
    const all = await db.channel.findMany({
      // 包含上次因「采集未返回」被下榜的频道，重新出现时自动恢复
      where: { youtubeId: { not: null }, OR: [{ status: { not: 'REMOVED' } }, { status: 'REMOVED', note: { startsWith: REMOVED_NOTE } }] },
      select: { id: true, youtubeId: true, status: true, lockedFields: true, countryCode: true, note: true }
    });
    await db.collectionJob.update({ where: { id: job.id }, data: { channelsTotal: all.length } });
    log(`共 ${all.length} 个频道，${Math.ceil(all.length / 50)} 次请求`);

    for (let i = 0; i < all.length; i += 50) {
      const batch = all.slice(i, i + 50);
      quota += 1;
      await db.collectionJob.update({ where: { id: job.id }, data: { heartbeatAt: new Date(), channelsUpdated: updated, quotaUsed: quota } });
      let items: YtChannel[] = [];
      try {
        items = await fetchChannelsByIds(batch.map((b) => b.youtubeId!), key);
      } catch (e: any) {
        log(`第 ${i / 50 + 1} 批失败：${e.message}`);
        if (/quota/i.test(e.message)) throw e;
        // 这批频道本周没有新数据：清空增长字段，不能把上周的增长当成本周的展示
        failedBatches++;
        failedChannels += batch.length;
        await db.channel.updateMany({
          where: { id: { in: batch.map((b) => b.id) } },
          data: { weeklySubGrowth: null, weeklyGrowthRate: null, fourWeekSubGrowth: null, weeklyViewGrowth: null, recentVideos: null }
        });
        continue;
      }
      const byYt = new Map(items.map((it) => [it.youtubeId, it]));
      const ids = batch.map((b) => b.id);
      const prev = await db.channelSnapshot.findMany({
        where: { channelId: { in: ids }, weekStart: { in: [addDays(ws, -7), addDays(ws, -28)] } },
        select: { channelId: true, weekStart: true, subscriberCount: true, viewCount: true, videoCount: true }
      });
      const p1 = new Map(prev.filter((p) => p.weekStart.getTime() === addDays(ws, -7).getTime()).map((p) => [p.channelId, p]));
      const p4 = new Map(prev.filter((p) => p.weekStart.getTime() === addDays(ws, -28).getTime()).map((p) => [p.channelId, p]));

      for (const ch of batch) {
        const yt = byYt.get(ch.youtubeId!);
        if (!yt) {
          // API 不再返回：频道被删除或封禁。仍会在之后的采集中复查
          if (ch.status !== 'REMOVED') await db.channel.update({ where: { id: ch.id }, data: { status: 'REMOVED', note: `${REMOVED_NOTE}（${week}），可能已删除或封禁` } });
          continue;
        }
        const locked = new Set(ch.lockedFields);
        const subs = yt.subscriberCount === null ? null : BigInt(yt.subscriberCount);
        const views = yt.viewCount === null ? null : BigInt(yt.viewCount);
        const a = p1.get(ch.id);
        const b = p4.get(ch.id);
        const growth = subs !== null && a?.subscriberCount != null ? subs - a.subscriberCount : null;
        const rate = growth !== null && a?.subscriberCount ? Number(growth) / Number(a.subscriberCount) : null;
        const growth4 = subs !== null && b?.subscriberCount != null ? subs - b.subscriberCount : null;
        const viewGrowth = views !== null && a?.viewCount != null ? views - a.viewCount : null;
        const recent = yt.videoCount !== null && b?.videoCount != null ? Math.max(0, yt.videoCount - b.videoCount) : null;

        if (yt.country && !knownCountries.has(yt.country)) {
          await db.country.upsert({ where: { code: yt.country }, create: { code: yt.country, name: yt.country, sort: 999 }, update: {} });
          knownCountries.add(yt.country);
        }

        let status = ch.status;
        if (status === 'REMOVED') status = 'WATCH'; // 重新出现：先回观察池，下面按订阅数决定是否上榜
        if (status === 'ACTIVE' && subs !== null && subs < BigInt(MIN_SUBSCRIBERS)) status = 'WATCH';
        if (status === 'WATCH' && subs !== null && subs >= BigInt(MIN_SUBSCRIBERS)) status = 'ACTIVE';

        const data: any = {
          status,
          ...(ch.status === 'REMOVED' ? { note: null } : {}),
          hiddenSubscriberCount: yt.hiddenSubscriberCount,
          videoCount: yt.videoCount,
          weeklySubGrowth: growth,
          weeklyGrowthRate: rate,
          fourWeekSubGrowth: growth4,
          weeklyViewGrowth: viewGrowth,
          recentVideos: recent,
          lastSyncedAt: now
        };
        const set = (field: string, value: unknown) => {
          if (!locked.has(field) && value !== null && value !== undefined) data[field] = value;
        };
        set('title', yt.title);
        // 中文博主：国家为中国大陆/港澳台的频道自动标注（只会打开，不会自动取消；手工锁定后不再改动）
        if (!locked.has('isChinese') && yt.country && ['CN', 'TW', 'HK', 'MO'].includes(yt.country)) data.isChinese = true;
        set('description', yt.description);
        set('thumbnailUrl', yt.thumbnailUrl);
        set('handle', yt.handle);
        // 国家只在为空时用 YouTube 数据补齐，不覆盖人工设置
        if (!ch.countryCode) set('countryCode', yt.country);
        set('publishedAt', yt.publishedAt ? new Date(yt.publishedAt) : null);
        if (!locked.has('subscriberCount')) data.subscriberCount = subs;
        if (!locked.has('viewCount')) data.viewCount = views;

        await db.channel.update({ where: { id: ch.id }, data });
        await db.channelSnapshot.upsert({
          where: { channelId_week: { channelId: ch.id, week } },
          create: { channelId: ch.id, week, weekStart: ws, subscriberCount: subs, viewCount: views, videoCount: yt.videoCount },
          update: { subscriberCount: subs, viewCount: views, videoCount: yt.videoCount }
        });
        updated++;
      }
      await db.collectionJob.update({ where: { id: job.id }, data: { channelsUpdated: updated, quotaUsed: quota } });
    }

    // 3. 重算全球排名
    await db.$executeRaw`
      UPDATE "Channel" c SET "rankGlobal" = r.rn
      FROM (SELECT id, row_number() OVER (ORDER BY "subscriberCount" DESC) AS rn FROM "Channel" WHERE status = 'ACTIVE' AND "subscriberCount" IS NOT NULL) r
      WHERE c.id = r.id`;
    await db.$executeRaw`UPDATE "Channel" SET "rankGlobal" = NULL WHERE status <> 'ACTIVE' OR "subscriberCount" IS NULL`;

    // 有批次失败时标记为「部分失败」，并说明影响范围
    await db.collectionJob.update({
      where: { id: job.id },
      data: {
        status: failedBatches ? 'partial' : 'success',
        error: failedBatches ? `${failedBatches} 批请求失败，${failedChannels} 个频道本周未更新（增长数据已清空，下次采集会重试）` : null,
        channelsUpdated: updated,
        quotaUsed: quota,
        finishedAt: new Date()
      }
    });
    invalidateAll();
    log(`完成：更新 ${updated} 个频道，消耗配额约 ${quota}`);
    return { jobId: job.id, updated, quota };
  } catch (e: any) {
    await db.collectionJob.update({ where: { id: job.id }, data: { status: 'failed', error: String(e.message || e).slice(0, 1000), channelsUpdated: updated, quotaUsed: quota, finishedAt: new Date() } });
    log(`失败：${e.message}`);
    throw e;
  }
}
