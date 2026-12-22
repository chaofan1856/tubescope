export const dynamic = 'force-dynamic';
import { cookies, headers } from 'next/headers';
import { NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { logPageView } from '@/lib/writeBuffer';
import { getSession } from '@/lib/session';
import { isSafePath } from '@/lib/safe';
import { clientIp, hit } from '@/lib/ratelimit';

const BOT = /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|headless|lighthouse|curl|wget|python|axios/i;

// 访问统计：不记录 IP，只记录路径、来源和匿名访客 ID
export async function POST(req: Request) {
  const ua = headers().get('user-agent') || '';
  if (BOT.test(ua)) return new NextResponse(null, { status: 204 });
  // 每个 IP 每分钟最多记 60 次，防止刷量
  if (!hit(`track:${clientIp()}`, 60, 60_000)) return new NextResponse(null, { status: 204 });
  let body: { path?: string; referrer?: string | null } = {};
  try {
    body = JSON.parse(await req.text());
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  const path = String(body.path || '').slice(0, 300);
  if (!isSafePath(path) || path.startsWith('/admin') || path.startsWith('/api')) return new NextResponse(null, { status: 204 });
  let referrer = body.referrer ? String(body.referrer).slice(0, 500) : null;
  try {
    // 站内跳转不算来源
    if (referrer && new URL(referrer).host === headers().get('host')) referrer = null;
  } catch {
    referrer = null;
  }
  let vid = cookies().get('ts_vid')?.value;
  const res = new NextResponse(null, { status: 204 });
  // cookie 可被客户端随意修改，格式不对就重新生成
  if (!vid || !/^[0-9a-f-]{36}$/i.test(vid)) {
    vid = randomUUID();
    res.cookies.set('ts_vid', vid, { httpOnly: true, sameSite: 'lax', maxAge: 60 * 60 * 24 * 365, path: '/' });
  }
  const s = await getSession();
  logPageView({ path, referrer, visitorId: vid, userId: s?.uid });
  return res;
}
