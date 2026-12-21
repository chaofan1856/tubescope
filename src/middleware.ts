import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE, verifySession } from './lib/token';
import { checkRequest, requestIp } from './lib/guard';
import { LANG_COOKIE, isLang } from './lib/i18n'; // index 不引入词典，可以放心在 middleware 里用

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const session = await verifySession(req.cookies.get(SESSION_COOKIE)?.value);
  const isApi = pathname.startsWith('/api/');

  // 反爬检查。后台（已有管理员鉴权）、邮件服务回调、退订链接不检查
  const exempt = pathname.startsWith('/admin') || pathname.startsWith('/api/admin') || pathname.startsWith('/api/webhooks') || pathname.startsWith('/api/unsubscribe');
  if (!exempt) {
    // 真正的 Next.js 预加载同时带 RSC: 1；只带预加载头的请求会拿到完整 HTML，按普通页面计数
    const prefetch = req.headers.get('rsc') === '1' && !!(req.headers.get('next-router-prefetch') || req.headers.get('purpose') === 'prefetch');
    const blocked = checkRequest({
      ip: requestIp(req.headers),
      ua: req.headers.get('user-agent') || '',
      path: pathname,
      kind: isApi ? 'api' : prefetch ? 'prefetch' : 'page',
      loggedIn: !!session
    });
    if (blocked) return blockedResponse(blocked.status, blocked.retryAfter, isApi);
  }

  if (pathname.startsWith('/admin') || pathname.startsWith('/api/admin')) {
    if (!session || session.role !== 'ADMIN') {
      if (isApi) return NextResponse.json({ error: '需要管理员权限' }, { status: session ? 403 : 401 });
      const url = req.nextUrl.clone();
      url.pathname = '/auth';
      url.search = `?next=${encodeURIComponent(pathname + search)}`;
      return NextResponse.redirect(url);
    }
  }

  // 后台固定中文、从左到右；告诉根布局不要按访客语言设置 <html lang dir>
  if (pathname.startsWith('/admin')) {
    const h = new Headers(req.headers);
    h.set('x-ts-admin', '1');
    return NextResponse.next({ request: { headers: h } });
  }

  if (pathname.startsWith('/account') || pathname.startsWith('/submit')) {
    if (!session) {
      const url = req.nextUrl.clone();
      url.pathname = '/auth';
      url.search = `?next=${encodeURIComponent(pathname + search)}`;
      return NextResponse.redirect(url);
    }
  }
  // ?hl=en / ?hl=es 等：写入语言 cookie，并让本次请求立即生效（便于分享和搜索引擎抓取英文页）
  const lang = req.nextUrl.searchParams.get('hl');
  if (isLang(lang) && !isApi) {
    const h = new Headers(req.headers);
    const others = (req.headers.get('cookie') || '').split(/;\s*/).filter((c) => c && !c.startsWith(`${LANG_COOKIE}=`));
    h.set('cookie', [...others, `${LANG_COOKIE}=${lang}`].join('; '));
    const res = NextResponse.next({ request: { headers: h } });
    res.cookies.set(LANG_COOKIE, lang, { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' });
    return res;
  }
  return NextResponse.next();
}

function blockedResponse(status: 403 | 429, retryAfter: number, isApi: boolean) {
  const headers: Record<string, string> = { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' };
  if (retryAfter) headers['retry-after'] = String(retryAfter);
  const msg = status === 429 ? '访问太频繁，请稍后再试 · Too many requests, please slow down' : '访问被拒绝 · Access denied';
  if (isApi) return NextResponse.json({ error: msg }, { status, headers });
  const html = `<!doctype html><html lang="zh"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${status}</title></head><body style="font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:90vh;margin:0;background:#F5F6FA;color:#0E1222"><div style="text-align:center;padding:24px"><div style="font-size:56px;font-weight:800;background:linear-gradient(90deg,#2438E8,#A66BFF,#FF5C8A);-webkit-background-clip:text;color:transparent">${status}</div><p style="font-size:16px">${msg}</p>${retryAfter ? `<p style="color:#6B7285;font-size:13px">${Math.ceil(retryAfter / 60)} min</p>` : ''}<p><a href="/" style="color:#2438E8">TubeScope</a></p></div></body></html>`;
  return new NextResponse(html, { status, headers: { ...headers, 'content-type': 'text/html; charset=utf-8' } });
}

export const config = {
  // 页面都经过 middleware（处理 ?hl=），静态资源除外
  matcher: ['/((?!_next/static|_next/image|favicon.svg|robots.txt|sitemap).*)']
};
