export const dynamic = 'force-dynamic';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { db } from '@/lib/db';
import { api, HttpError, setSession } from '@/lib/session';
import { clientIp, hit, limit, peek } from '@/lib/ratelimit';

const ACCT_MAX = 10;
// 邮箱不存在时也做一次同等耗时的比对，避免从响应时间判断账号是否存在
const DUMMY_HASH = bcrypt.hashSync('tubescope-dummy-password', 10);

const Body = z.object({ email: z.string().email(), password: z.string().min(1) });

export const POST = api(async (req: Request) => {
  const ip = clientIp();
  limit(`login:ip:${ip}`, 30, 15 * 60_000, '尝试次数过多，请 15 分钟后再试');
  const b = Body.parse(await req.json());
  const email = b.email.toLowerCase();
  // 同一账号连续失败 10 次锁定 15 分钟（成功登录不计数）
  // 锁定期间密码正确也拒绝，否则攻击者可以从 429 / 200 的区别判断是否猜中
  const acctKey = `login:acct:${email}`;
  if (peek(acctKey) >= ACCT_MAX) throw new HttpError(429, '该账号尝试次数过多，请 15 分钟后再试');
  const user = await db.user.findUnique({ where: { email } });
  const ok = await bcrypt.compare(b.password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok) {
    if (!hit(acctKey, ACCT_MAX, 15 * 60_000)) throw new HttpError(429, '该账号尝试次数过多，请 15 分钟后再试');
    throw new HttpError(401, '邮箱或密码错误');
  }
  await setSession({ uid: user.id, email: user.email, role: user.role, name: user.name, tv: user.tokenVersion });
  return { ok: true, role: user.role };
});
