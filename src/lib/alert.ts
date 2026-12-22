// 采集失败提醒：发给所有管理员，每天最多一封
import { db } from './db';
import { sendRaw } from './email';
import { escapeHtml as esc } from './safe';
import { getSeo } from './settings';

export async function alertCollectFailed(day: string, error: string) {
  const key = `collect-alert:${day}`;
  try {
    await db.setting.create({ data: { key, value: { at: new Date().toISOString() } } });
  } catch (e: any) {
    if (e?.code === 'P2002') return;
    throw e;
  }
  const [admins, seo] = await Promise.all([db.user.findMany({ where: { role: 'ADMIN' }, select: { email: true } }), getSeo()]);
  const url = `${seo.siteUrl.replace(/\/$/, '')}/admin/jobs`;
  for (const a of admins) {
    await sendRaw(
      a.email,
      `${seo.siteName} 每日采集失败（${day}）`,
      `<p>今天的数据采集失败，系统会自动重试。</p><p>原因：${esc(error)}</p><p><a href="${esc(url)}">在后台查看采集任务</a></p>`,
      'collect_alert'
    );
  }
}
