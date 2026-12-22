export const dynamic = 'force-dynamic';
import { db } from '@/lib/db';
import { getT } from '@/lib/i18n/server';
import { api, requireUser } from '@/lib/session';
import { limit } from '@/lib/ratelimit';
import { fetchChannelByHandle, fetchChannelsByIds, parseChannelInput } from '@/lib/youtube';

// 提交收录时识别频道：先查库，再用 YouTube API（如果配置了密钥）
// 需要登录并限流，避免消耗每日采集共用的 YouTube API 配额
export const GET = api(async (req: Request) => {
  const s = await requireUser();
  const q = (new URL(req.url).searchParams.get('q') || '').slice(0, 300);
  const p = parseChannelInput(q);
  if (!p) return { found: 'none', message: getT()('无法识别，请粘贴频道主页链接或 @handle') };
  const hit = await db.channel.findFirst({
    where: p.youtubeId ? { youtubeId: p.youtubeId } : { handle: { equals: p.handle, mode: 'insensitive' } },
    select: { id: true, title: true, handle: true, subscriberCount: true, thumbnailUrl: true }
  });
  if (hit) return { found: 'indexed', channel: { ...hit, subscriberCount: hit.subscriberCount === null ? null : Number(hit.subscriberCount) } };
  const key = process.env.YOUTUBE_API_KEY;
  if (key) limit(`lookup:${s.uid}`, 30, 60 * 60_000, '识别次数太多，请稍后再试');
  if (!key) return { found: 'none', message: getT()('未收录。服务器未配置 YouTube API，提交后由管理员人工核对') };
  try {
    const yt = p.youtubeId ? (await fetchChannelsByIds([p.youtubeId], key))[0] : await fetchChannelByHandle(p.handle!, key);
    if (!yt) return { found: 'none', message: getT()('YouTube 上没有找到这个频道') };
    return { found: 'youtube', channel: { title: yt.title, handle: yt.handle, subscriberCount: yt.subscriberCount, thumbnailUrl: yt.thumbnailUrl } };
  } catch (e: any) {
    return { found: 'none', message: getT()('识别失败：{msg}', { msg: e.message }) };
  }
});
