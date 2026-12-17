import { Resend } from 'resend';
import { escapeHtml } from './safe';
import { db } from './db';
import { getResendConfig, getSeo } from './settings';

export const EMAIL_TEMPLATE_DEFAULTS = [
  {
    key: 'verify_code',
    name: '注册验证码',
    subject: '你的 {{siteName}} 验证码：{{code}}',
    html: '<p>你好，</p><p>你的验证码是 <b style="font-size:20px">{{code}}</b>，10 分钟内有效。</p><p>如果不是你本人操作，请忽略这封邮件。</p>'
  },
  {
    key: 'weekly_digest',
    name: '每周周报',
    subject: '{{siteName}} 周报：你收藏的频道本周变化（{{week}}）',
    html: '<p>你好，以下是你收藏的频道本周的订阅变化：</p>{{list}}<p><a href="{{siteUrl}}/account">在个人中心查看全部</a></p>{{unsubscribe}}'
  },
  {
    key: 'submission_result',
    name: '收录结果通知',
    subject: '你提交的频道审核结果：{{result}}',
    html: '<p>你提交的 {{channel}}（{{type}}）审核结果：<b>{{result}}</b>。</p><p>{{note}}</p>'
  },
  {
    key: 'claim_verify',
    name: '认领验证',
    subject: '认领频道 {{channel}} 的验证步骤',
    html: '<p>请把验证码 <b>{{code}}</b> 临时加到频道简介中，然后回到 {{siteName}} 点击「完成验证」。验证通过后即可删除。</p>'
  }
];

// 这些变量由程序生成、本身就是 HTML，原样插入；其余变量一律转义，防止用户输入注入邮件 HTML
const RAW_VARS = new Set(['list', 'unsubscribe']);

/** 渲染模板。html=true 时转义变量；{{{x}}} 三个括号也表示原样插入 */
export function render(tpl: string, vars: Record<string, string>, html = false) {
  return tpl
    .replace(/\{\{\{\s*(\w+)\s*\}\}\}/g, (_m, k) => vars[k] ?? '')
    .replace(/\{\{\s*(\w+)\s*\}\}/g, (_m, k) => (html && !RAW_VARS.has(k) ? escapeHtml(vars[k] ?? '') : vars[k] ?? ''));
}

export async function sendRaw(to: string, subject: string, html: string, templateKey?: string, headers?: Record<string, string>) {
  const cfg = await getResendConfig();
  const log = await db.emailLog.create({ data: { to, subject, templateKey } });
  if (!cfg.apiKey || !cfg.fromEmail) {
    // 未配置 Resend：开发环境把邮件打印到控制台，方便本地调试
    console.log(`\n[email:dev] to=${to}\nsubject=${subject}\n${html}\n`);
    await db.emailLog.update({ where: { id: log.id }, data: { status: 'dev_logged' } });
    return { ok: true, dev: true };
  }
  try {
    const resend = new Resend(cfg.apiKey);
    const { data, error } = await resend.emails.send({
      from: `${cfg.fromName} <${cfg.fromEmail}>`,
      to,
      subject,
      html,
      replyTo: cfg.replyTo || undefined,
      headers
    });
    if (error) throw new Error(error.message);
    await db.emailLog.update({ where: { id: log.id }, data: { status: 'sent', resendId: data?.id } });
    return { ok: true, id: data?.id };
  } catch (e: any) {
    await db.emailLog.update({ where: { id: log.id }, data: { status: 'failed', error: String(e?.message || e).slice(0, 500) } });
    return { ok: false, error: String(e?.message || e) };
  }
}

export async function sendTemplate(key: string, to: string, vars: Record<string, string>, headers?: Record<string, string>) {
  const seo = await getSeo();
  const row = await db.emailTemplate.findUnique({ where: { key } });
  const tpl = row ?? EMAIL_TEMPLATE_DEFAULTS.find((t) => t.key === key);
  if (!tpl) throw new Error(`邮件模板不存在：${key}`);
  if (row && !row.enabled) return { ok: false, skipped: true };
  const all = { siteName: seo.siteName, siteUrl: seo.siteUrl, ...vars };
  let html = render(tpl.html, all, true);
  // 旧版模板里没有 {{unsubscribe}} 时，退订说明追加到末尾
  if (vars.unsubscribe && !/\{\{\{?\s*unsubscribe/.test(tpl.html)) html += vars.unsubscribe;
  return sendRaw(to, render(tpl.subject, all), html, key, headers);
}
