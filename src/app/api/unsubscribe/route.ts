export const dynamic = 'force-dynamic';
import { db } from '@/lib/db';
import { verifyUnsubscribe } from '@/lib/unsubscribe';

async function unsubscribe(req: Request) {
  const uid = await verifyUnsubscribe(new URL(req.url).searchParams.get('t'));
  if (!uid) return null;
  const r = await db.user.updateMany({ where: { id: uid }, data: { weeklyDigest: false } });
  return r.count > 0;
}

function page(title: string, text: string, status = 200) {
  return new Response(
    `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title></head><body style="font-family:-apple-system,'PingFang SC',sans-serif;max-width:480px;margin:80px auto;padding:0 20px;color:#0E1222"><h1 style="font-size:22px">${title}</h1><p style="color:#5B6275">${text}</p><p><a href="/account" style="color:#2438E8">前往个人中心</a></p></body></html>`,
    { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } }
  );
}

// 邮件里的退订链接
export async function GET(req: Request) {
  const ok = await unsubscribe(req);
  return ok ? page('已退订周报', '你将不再收到每周周报。之后可以在个人中心重新开启。') : page('链接无效', '退订链接无效或已过期，请登录后在个人中心关闭周报。', 400);
}

// RFC 8058 一键退订（邮箱客户端直接 POST）
export async function POST(req: Request) {
  const ok = await unsubscribe(req);
  return new Response(null, { status: ok ? 200 : 400 });
}
