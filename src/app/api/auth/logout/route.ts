export const dynamic = 'force-dynamic';
import { db } from '@/lib/db';
import { api, clearSession, getSession } from '@/lib/session';

// 退出时递增 tokenVersion，使该账号所有已签发的登录凭证（含被盗用的）立即失效
export const POST = api(async () => {
  const s = await getSession();
  if (s) await db.user.update({ where: { id: s.uid }, data: { tokenVersion: { increment: 1 } } }).catch(() => null);
  clearSession();
  return { ok: true };
});
