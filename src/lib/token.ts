// 会话令牌：只依赖 jose，可在 middleware（Edge）和 Node 中使用
import { SignJWT, jwtVerify } from 'jose';

export const SESSION_COOKIE = 'ts_session';

export type Session = { uid: string; email: string; role: 'USER' | 'ADMIN'; name?: string | null; tv?: number };

const DEV_SECRET = 'dev-only-change-me-to-a-long-random-string';

function secret() {
  const s = process.env.SESSION_SECRET;
  // 生产环境必须配置 32 位以上、且不是示例值的密钥，否则任何人都能伪造管理员令牌
  if (process.env.NODE_ENV === 'production' && (!s || s.length < 32 || s === DEV_SECRET)) {
    throw new Error('SESSION_SECRET must be a random string of at least 32 characters (not the example value)');
  }
  return new TextEncoder().encode(s || DEV_SECRET);
}

export async function signSession(s: Session): Promise<string> {
  return new SignJWT({ ...s })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('30d')
    .sign(secret());
}

export async function verifySession(token?: string | null): Promise<Session | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    if (!payload.uid) return null;
    return { uid: String(payload.uid), email: String(payload.email), role: payload.role === 'ADMIN' ? 'ADMIN' : 'USER', name: (payload.name as string) ?? null, tv: Number(payload.tv ?? 0) };
  } catch {
    return null;
  }
}
