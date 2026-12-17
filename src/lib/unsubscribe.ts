// 周报退订链接：签名令牌，无需登录即可一键退订
import { SignJWT, jwtVerify } from 'jose';

function key() {
  return new TextEncoder().encode(`unsub:${process.env.SESSION_SECRET || 'dev-only-change-me-to-a-long-random-string'}`);
}

export async function unsubscribeToken(uid: string) {
  return new SignJWT({ uid, p: 'digest' }).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('180d').sign(key());
}

export async function verifyUnsubscribe(token: string | null): Promise<string | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key());
    return payload.p === 'digest' && payload.uid ? String(payload.uid) : null;
  } catch {
    return null;
  }
}
