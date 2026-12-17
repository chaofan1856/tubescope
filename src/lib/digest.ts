// 每周周报：给开启了周报、并且有收藏的用户发送收藏频道的本周变化
import { db } from './db';
import { sendTemplate } from './email';
import { fmtCount, fmtGrowth } from './format';
import { isoWeek } from './week';
import { escapeHtml as esc } from './safe';
import { getResendConfig, getSeo } from './settings';
import { unsubscribeToken } from './unsubscribe';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
// Resend 默认每秒约 2 个请求，这里每封间隔 600ms，遇到限流再退避重试
const GAP_MS = 600;

export async function runDigest(log: (m: string) => void = console.log) {
  const week = isoWeek().key;
  const [cfg, seo] = await Promise.all([getResendConfig(), getSeo()]);
  const base = seo.siteUrl.replace(/\/$/, '');
  const users = await db.user.findMany({
    where: { weeklyDigest: true, favorites: { some: {} } },
    select: { id: true, email: true, favorites: { include: { channel: { select: { title: true, subscriberCount: true, weeklySubGrowth: true } } }, take: 50 } }
  });
  let sent = 0;
  for (const u of users) {
    const rows = u.favorites
      .map((f) => f.channel)
      .sort((a, b) => Number(b.weeklySubGrowth ?? 0) - Number(a.weeklySubGrowth ?? 0))
      .map((c) => `<tr><td style="padding:6px 12px 6px 0">${esc(c.title)}</td><td style="padding:6px 12px;text-align:right">${fmtCount(c.subscriberCount)}</td><td style="padding:6px 0;text-align:right;color:#0B8A43">${fmtGrowth(c.weeklySubGrowth)}</td></tr>`)
      .join('');
    const list = `<table style="border-collapse:collapse;font-size:14px"><tr><th align="left">频道</th><th align="right">订阅</th><th align="right">本周</th></tr>${rows}</table>`;
    const url = `${base}/api/unsubscribe?t=${encodeURIComponent(await unsubscribeToken(u.id))}`;
    const unsubscribe = cfg.unsubscribeLink ? `<p style="font-size:12px;color:#8A90A2">不想再收到周报？<a href="${esc(url)}" style="color:#8A90A2">一键退订</a></p>` : '';
    // 退订头始终带上，邮箱客户端会显示「退订」按钮，有利于送达率
    const headers = { 'List-Unsubscribe': `<${url}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' };
    let r = await sendTemplate('weekly_digest', u.email, { week, list, unsubscribe }, headers);
    for (let i = 0; !r.ok && 'error' in r && /429|rate/i.test(String(r.error)) && i < 3; i++) {
      await sleep(2000 * (i + 1));
      r = await sendTemplate('weekly_digest', u.email, { week, list, unsubscribe }, headers);
    }
    if (r.ok) sent++;
    else log(`周报发送失败：${u.email} ${'error' in r ? r.error : ''}`);
    await sleep(GAP_MS);
  }
  log(`周报：${users.length} 个用户，成功 ${sent}`);
  return { users: users.length, sent };
}
