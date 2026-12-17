import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE, verifySession } from './lib/token';
const LANG_COOKIE = 'ts_lang'; // 与 lib/i18n 中一致；不直接引入，避免把词典打进 middleware

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const session = await verifySession(req.cookies.get(SESSION_COOKIE)?.value);
  const isApi = pathname.startsWith('/api/');

  if (pathname.startsWith('/admin') || pathname.startsWith('/api/admin')) {
    if (!session || session.role !== 'ADMIN') {
      if (isApi) return NextResponse.json({ error: '需要管理员权限' }, { status: session ? 403 : 401 });
      const url = req.nextUrl.clone();
      url.pathname = '/auth';
      url.search = `?next=${encodeURIComponent(pathname + search)}`;
      return NextResponse.redirect(url);
    }
  }

  if (pathname.startsWith('/account') || pathname.startsWith('/submit')) {
    if (!session) {
      const url = req.nextUrl.clone();
      url.pathname = '/auth';
      url.search = `?next=${encodeURIComponent(pathname + search)}`;
      return NextResponse.redirect(url);
    }
  }
  // ?hl=en / ?hl=zh：写入语言 cookie，并让本次请求立即生效（便于分享和搜索引擎抓取英文页）
  const lang = req.nextUrl.searchParams.get('hl');
  if ((lang === 'zh' || lang === 'en') && !isApi) {
    const h = new Headers(req.headers);
    const others = (req.headers.get('cookie') || '').split(/;\s*/).filter((c) => c && !c.startsWith(`${LANG_COOKIE}=`));
    h.set('cookie', [...others, `${LANG_COOKIE}=${lang}`].join('; '));
    const res = NextResponse.next({ request: { headers: h } });
    res.cookies.set(LANG_COOKIE, lang, { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' });
    return res;
  }
  return NextResponse.next();
}

export const config = {
  // 页面都经过 middleware（处理 ?hl=），静态资源除外
  matcher: ['/((?!_next/static|_next/image|favicon.svg|robots.txt|sitemap).*)']
};
