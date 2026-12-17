export const dynamic = 'force-dynamic';
import { z } from 'zod';
import { api, HttpError, requireAdmin } from '@/lib/session';
import { sendRaw, sendTemplate } from '@/lib/email';

const Body = z.object({ to: z.string().email(), template: z.string().optional() });

export const POST = api(async (req: Request) => {
  await requireAdmin();
  const b = Body.parse(await req.json());
  const r = b.template
    ? await sendTemplate(b.template, b.to, { code: '123456', week: '测试周', list: '<p>（示例列表）</p>', channel: '示例频道', type: '收录', result: '已通过', note: '这是一封测试邮件' })
    : await sendRaw(b.to, 'TubeScope 测试邮件', '<p>如果你收到这封邮件，说明 Resend 配置正确。</p>', 'test');
  if (!r.ok) throw new HttpError(502, `发送失败：${(r as any).error || '模板已停用'}`);
  return r;
});
