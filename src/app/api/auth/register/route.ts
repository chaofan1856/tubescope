export const dynamic = 'force-dynamic';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { timingSafeEqual } from 'crypto';
import { db } from '@/lib/db';
import { api, HttpError, setSession } from '@/lib/session';
import { clientIp, limit } from '@/lib/ratelimit';

const MAX_ATTEMPTS = 5;

const Body = z.object({
  email: z.string().email('邮箱格式不正确').max(200),
  code: z.string().length(6, '验证码为 6 位'),
  password: z.string().min(8, '密码至少 8 位').max(100)
});

export const POST = api(async (req: Request) => {
  limit(`reg:ip:${clientIp()}`, 20, 15 * 60_000);
  const b = Body.parse(await req.json());
  const email = b.email.toLowerCase();
  if (await db.user.findUnique({ where: { email } })) throw new HttpError(409, '该邮箱已注册');
  const rec = await db.emailCode.findFirst({ where: { email, purpose: 'register', usedAt: null, expiresAt: { gt: new Date() } }, orderBy: { createdAt: 'desc' } });
  if (!rec || rec.attempts >= MAX_ATTEMPTS) throw new HttpError(400, '验证码错误或已过期，请重新获取');
  // 先原子地占用一次尝试机会再比对：并发请求不能绕过 5 次上限
  const took = await db.emailCode.updateMany({ where: { id: rec.id, usedAt: null, attempts: { lt: MAX_ATTEMPTS } }, data: { attempts: { increment: 1 } } });
  if (!took.count) throw new HttpError(400, '验证码错误或已过期，请重新获取');
  const a = Buffer.from(rec.code);
  const c = Buffer.from(b.code);
  if (a.length !== c.length || !timingSafeEqual(a, c)) {
    const n = rec.attempts + 1;
    if (n >= MAX_ATTEMPTS) await db.emailCode.updateMany({ where: { id: rec.id, usedAt: null }, data: { usedAt: new Date() } });
    if (n >= MAX_ATTEMPTS) throw new HttpError(400, '验证码输错次数过多，请重新获取');
    throw new HttpError(400, '验证码错误，还可以再试 {n} 次', { n: MAX_ATTEMPTS - n });
  }
  // 条件更新防止并发重复使用
  const used = await db.emailCode.updateMany({ where: { id: rec.id, usedAt: null }, data: { usedAt: new Date() } });
  if (!used.count) throw new HttpError(400, '验证码已使用，请重新获取');
  const user = await db.user.create({ data: { email, passwordHash: await bcrypt.hash(b.password, 10), emailVerifiedAt: new Date() } });
  await setSession({ uid: user.id, email: user.email, role: user.role, name: user.name, tv: user.tokenVersion });
  return { ok: true };
});
