export const dynamic = 'force-dynamic';
import { db } from '@/lib/db';
import { api, HttpError, requireAdmin } from '@/lib/session';
import { failStaleJobs, hasRunningJob, runCollect } from '@/lib/collector';
import { runDigest } from '@/lib/digest';
import { audit } from '@/lib/audit';

export const GET = api(async () => {
  await requireAdmin();
  await failStaleJobs();
  const jobs = await db.collectionJob.findMany({ orderBy: { startedAt: 'desc' }, take: 50 });
  return { jobs, hasKey: !!process.env.YOUTUBE_API_KEY };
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
    const r = await runDigest();
    await audit(s.uid, 'run', 'digest', null, undefined, r);
    return { ok: true, ...r };
  }
  throw new HttpError(400, '未知操作');
});
