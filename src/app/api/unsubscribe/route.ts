export const dynamic = 'force-dynamic';
import { db } from '@/lib/db';
import { verifyUnsubscribe } from '@/lib/unsubscribe';
import { escapeHtml } from '@/lib/safe';
import { getLang } from '@/lib/i18n/server';
import { langInfo, translate } from '@/lib/i18n';

async function unsubscribe(req: Request) {
  const uid = await verifyUnsubscribe(new URL(req.url).searchParams.get('t'));
  if (!uid) return null;
  const r = await db.user.updateMany({ where: { id: uid }, data: { weeklyDigest: false } });
  return r.count > 0;
}

// 标题、正文传中文原文，按访问者语言翻译
function page(titleKey: string, textKey: string, status = 200, extra = '') {
  const lang = getLang();
  const info = langInfo(lang);
  const title = escapeHtml(translate(lang, titleKey));
  const text = escapeHtml(translate(lang, textKey));
  return new Response(
    `<!doctype html><html lang="${info.locale}" dir="${info.dir}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title></head><body style="font-family:-apple-system,'PingFang SC',sans-serif;max-width:480px;margin:80px auto;padding:0 20px;color:#0E1222"><h1 style="font-size:22px">${title}</h1><p style="color:#5B6275">${text}</p>${extra}<p><a href="/account" style="color:#2438E8">${escapeHtml(translate(lang, '前往个人中心'))}</a></p></body></html>`,
    { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } }
  );
}

// 邮件里的退订链接：只显示确认按钮，不直接退订。
// 邮箱的安全扫描（如 Outlook 安全链接）会自动打开邮件里的链接，GET 直接退订会让用户莫名其妙被退订。
export async function GET(req: Request) {
  const t = new URL(req.url).searchParams.get('t');
  if (!(await verifyUnsubscribe(t))) return page('链接无效', '退订链接无效或已过期，请登录后在个人中心关闭周报。', 400);
  const action = `/api/unsubscribe?t=${encodeURIComponent(t!)}`;
  const form = `<form method="post" action="${escapeHtml(action)}"><input type="hidden" name="confirm" value="1"><button type="submit" style="font-size:15px;padding:10px 22px;border:0;border-radius:999px;background:#0E1222;color:#fff;cursor:pointer">${escapeHtml(translate(getLang(), '确认退订'))}</button></form>`;
  return page('退订每周周报', '点击下面的按钮后，将不再收到每周周报。之后可以在个人中心重新开启。', 200, form);
}

// 两种 POST：确认页的表单（body 含 confirm=1，返回结果页）；RFC 8058 一键退订（邮箱客户端直接 POST，返回空响应）
export async function POST(req: Request) {
  const body = await req.text().catch(() => '');
  const ok = await unsubscribe(req);
  if (new URLSearchParams(body).get('confirm') === '1') {
    return ok ? page('已退订周报', '你将不再收到每周周报。之后可以在个人中心重新开启。') : page('链接无效', '退订链接无效或已过期，请登录后在个人中心关闭周报。', 400);
  }
  return new Response(null, { status: ok ? 200 : 400 });
}
