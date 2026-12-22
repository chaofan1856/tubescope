// 采集容器入口：常驻进程，每天太平洋时间 COLLECT_HOUR 点（默认 1 点，北京时间 16 或 17 点）后采集一次。
// 失败后每 30 分钟重试，一天最多 6 次；容器重启后会接着未完成的部分继续。周一采集完成后发送周报。
import { hasRunningJob, runCollect, Stopped } from '../src/lib/collector';
import { digestBusy, runDigest } from '../src/lib/digest';
import { alertCollectFailed } from '../src/lib/alert';
import { db } from '../src/lib/db';
import { collectDay } from '../src/lib/week';

const TICK = 60_000;
const RETRY_MS = 30 * 60_000;
const MAX_TRIES = 6;
const h = Number(process.env.COLLECT_HOUR || 1);
const HOUR = Number.isFinite(h) ? Math.min(23, Math.max(0, Math.floor(h))) : 1;
const log = (m: string) => console.log(`${new Date().toISOString()} ${m}`);

let stopping = false;
let wake: () => void = () => {};
for (const s of ['SIGTERM', 'SIGINT'] as const)
  process.on(s, () => {
    log('收到停止信号，写完当前一批后退出');
    stopping = true;
    wake();
  });

async function tick() {
  const today = collectDay();
  if (today.hour < HOUR) return;
  if (await hasRunningJob()) return; // 后台手动触发的任务还在运行
  const jobs = await db.collectionJob.findMany({ where: { day: today.day }, orderBy: { startedAt: 'desc' } });
  const finished = jobs.some((j) => j.status === 'success' || j.status === 'partial');
  if (!finished) {
    // 被重启打断的不算失败，马上继续
    const failed = jobs.filter((j) => j.status === 'failed' && !/^任务(被停止|中断)/.test(j.error || ''));
    if (failed.length >= MAX_TRIES) return;
    if (failed[0]?.finishedAt && Date.now() - failed[0].finishedAt.getTime() < RETRY_MS) return;
    try {
      await runCollect({ trigger: 'schedule', log, shouldStop: () => stopping });
    } catch (e: any) {
      if (!(e instanceof Stopped) && !/已有采集任务/.test(e?.message)) await alertCollectFailed(today.key, String(e?.message || e));
      return;
    }
  }
  // 周一采集完成后发周报；周一没采集成功时，周二、周三补发。每周只发一次
  if ([1, 2, 3].includes(today.day.getUTCDay()) && !stopping && !(await digestBusy())) await runDigest(log);
}

async function main() {
  if (!process.env.YOUTUBE_API_KEY) log('未配置 YOUTUBE_API_KEY，采集不会运行。填写 .env 后执行 docker compose up -d worker');
  else log(`采集进程已启动，每天太平洋时间 ${HOUR} 点后运行`);
  while (!stopping) {
    if (process.env.YOUTUBE_API_KEY) await tick().catch((e) => log(`检查失败，稍后重试：${e?.message || e}`));
    if (stopping) break;
    await new Promise<void>((r) => {
      wake = r;
      setTimeout(r, TICK);
    });
  }
  await db.$disconnect();
  process.exit(0);
}
main();
