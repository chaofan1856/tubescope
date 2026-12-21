import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { cache } from 'react';
import { SESSION_COOKIE, Session, signSession, verifySession } from './token';
import { db } from './db';
import { translate, type Lang } from './i18n';
import { getLang } from './i18n/server';
import { cached } from './cache';

/**
 * 读取并校验登录状态：令牌签名有效之外，还要求用户仍存在、tokenVersion 一致，
 * 角色以数据库为准（降级或删除的管理员立即失效）。同一请求内只查一次库。
 */
export const getSession = cache(async (): Promise<Session | null> => {
  const t = await verifySession(cookies().get(SESSION_COOKIE)?.value);
  if (!t) return null;
  // 用户信息缓存 30 秒；退出登录、修改资料时会立即删除（见 forget('user:'+uid)）
  const u = await cached(`user:${t.uid}`, 30_000, () =>
    db.user.findUnique({ where: { id: t.uid }, select: { id: true, email: true, role: true, name: true, tokenVersion: true } })
  ).catch(() => null);
  if (!u || u.tokenVersion !== (t.tv ?? 0)) return null;
  return { uid: u.id, email: u.email, role: u.role, name: u.name, tv: u.tokenVersion };
});

export async function setSession(s: Session) {
  const token = await signSession(s);
  cookies().set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 30
  });
}

export function clearSession() {
  cookies().delete(SESSION_COOKIE);
}

/** message 写中文原文（i18n 的 key），可带 {n} 这类占位符；返回给前端时按用户语言翻译 */
export class HttpError extends Error {
  constructor(public status: number, message: string, public vars?: Record<string, string | number>) {
    super(message);
  }
}

function tr(msg: string, vars?: Record<string, string | number>) {
  let lang: Lang = 'zh';
  try {
    lang = getLang();
  } catch {}
  return translate(lang, msg, vars);
}

export async function requireUser(): Promise<Session> {
  const s = await getSession();
  if (!s) throw new HttpError(401, '请先登录');
  return s;
}

export async function requireAdmin(): Promise<Session> {
  const s = await requireUser();
  if (s.role !== 'ADMIN') throw new HttpError(403, '需要管理员权限');
  return s;
}

/** 统一包装 API：捕获 HttpError、Zod 错误，返回 JSON */
export function api<T extends any[]>(fn: (...args: T) => Promise<Response | object>) {
  return async (...args: T) => {
    try {
      const r = await fn(...args);
      if (r instanceof Response) return r;
      return NextResponse.json(r, { headers: { 'cache-control': 'no-store' } });
    } catch (e: any) {
      if (e instanceof HttpError) return NextResponse.json({ error: tr(e.message, e.vars) }, { status: e.status });
      if (e instanceof SyntaxError) return NextResponse.json({ error: tr('请求格式错误') }, { status: 400 });
      if (e?.name === 'ZodError') return NextResponse.json({ error: tr(e.issues?.[0]?.message || '参数错误') }, { status: 400 });
      console.error(e);
      return NextResponse.json({ error: tr('服务器错误') }, { status: 500 });
    }
  };
}
