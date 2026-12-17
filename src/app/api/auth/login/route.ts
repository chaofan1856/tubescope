export const dynamic = 'force-dynamic';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { db } from '@/lib/db';
import { api, HttpError, setSession } from '@/lib/session';
import { clientIp, hit, limit } from '@/lib/ratelimit';

const Body = z.object({ email: z.string().email(), password: z.string().min(1) });

export const POST = api(async (req: Request) => {
  const ip = clientIp();
  limit(`login:ip:${ip}`, 30, 15 * 60_000, '尝试次数过多，请 15 分钟后再试');
  const b = Body.parse(await req.json());
  const email = b.email.toLowerCase();
  // 同一账号连续失败 10 次锁定 15 分钟（成功登录不计数）
  const acctKey = `login:acct:${email}`;
  const user = await db.user.findUnique({ where: { email } });
  if (!user || !(await bcrypt.compare(b.password, user.passwordHash))) {
    if (!hit(acctKey, 10, 15 * 60_000)) throw new HttpError(429, '该账号尝试次数过多，请 15 分钟后再试');
    throw new HttpError(401, '邮箱或密码错误');
  }
  await setSession({ uid: user.id, email: user.email, role: user.role, name: user.name, tv: user.tokenVersion });
  return { ok: true, role: user.role };
});
