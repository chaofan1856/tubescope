export const dynamic = 'force-dynamic';
import { db } from '@/lib/db';
import { api, HttpError, requireAdmin } from '@/lib/session';
import { dailyQuota, failStaleJobs, hasRunningJob, runCollect, usedToday } from '@/lib/collector';
import { digestBusy, runDigest } from '@/lib/digest';
import { audit } from '@/lib/audit';
import { isoWeek } from '@/lib/week';

export const GET = api(async () => {
  await requireAdmin();
  await failStaleJobs();
  const jobs = await db.collectionJob.findMany({ orderBy: { startedAt: 'desc' }, take: 50 });
  const used = await usedToday();
  return { jobs, hasKey: !!process.env.YOUTUBE_API_KEY, quota: { used: used.quota, limit: dailyQuota(), search: used.search } };
});

// 立即运行采集或周报。采集在后台执行，页面轮询任务列表查看进度
export const POST = api(async (req: Request) => {
  const s = await requireAdmin();
  const { action } = await req.json();
  if (action === 'collect') {
    if (!process.env.YOUTUBE_API_KEY) throw new HttpError(400, '服务器未配置 YOUTUBE_API_KEY');
    if (await hasRunningJob()) throw new HttpError(409, '已有采集任务在运行，请稍后再试');
    runCollect({ trigger: 'manual' }).catch((e) => console.error('[collect]', e.message));
    await audit(s.uid, 'run', 'collect', null);
    return { ok: true, started: true };
  }
  if (action === 'digest') {
    // 发送可能要几分钟（每封间隔 600ms），放到后台执行；同一周重复触发会被 runDigest 拒绝
    const week = isoWeek().key;
    if (await digestBusy()) throw new HttpError(409, `本周（${week}）的周报已经发送过或正在发送`);
    runDigest().catch((e) => console.error('[digest]', e.message));
    await audit(s.uid, 'run', 'digest', null);
    return { ok: true, started: true };
  }
  throw new HttpError(400, '未知操作');
});
