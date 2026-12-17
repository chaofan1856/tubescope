export const dynamic = 'force-dynamic';
import { z } from 'zod';
import { db } from '@/lib/db';
import { api, HttpError } from '@/lib/session';
import { sendTemplate } from '@/lib/email';
import { randomInt } from 'crypto';
import { clientIp, limit } from '@/lib/ratelimit';

const Body = z.object({ email: z.string().email('邮箱格式不正确').max(200) });

export const POST = api(async (req: Request) => {
  const ip = clientIp();
  limit(`code:ip:${ip}`, 5, 10 * 60_000, '发送太频繁，请 10 分钟后再试');
  limit(`code:ip-day:${ip}`, 20, 24 * 3600_000, '今天发送次数已达上限');
  const { email } = Body.parse(await req.json());
  const e = email.toLowerCase();
  if (await db.user.findUnique({ where: { email: e } })) throw new HttpError(409, '该邮箱已注册，请直接登录');
  const recent = await db.emailCode.findFirst({ where: { email: e, purpose: 'register', createdAt: { gt: new Date(Date.now() - 60_000) } } });
  if (recent) throw new HttpError(429, '发送太频繁，请 1 分钟后再试');
  const daily = await db.emailCode.count({ where: { email: e, purpose: 'register', createdAt: { gt: new Date(Date.now() - 24 * 3600_000) } } });
  if (daily >= 10) throw new HttpError(429, '该邮箱今天获取验证码次数已达上限');
  const code = String(randomInt(100000, 1000000));
  await db.emailCode.create({ data: { email: e, code, purpose: 'register', expiresAt: new Date(Date.now() + 10 * 60_000) } });
  const r = await sendTemplate('verify_code', e, { code });
  if (!r.ok && !('skipped' in r)) throw new HttpError(502, '邮件发送失败，请稍后再试');
  return { ok: true, dev: 'dev' in r && r.dev };
});
