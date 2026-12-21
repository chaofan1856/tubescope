import { db } from '@/lib/db';
import { categoryOptions, countryOptions } from '@/lib/lists';
import SubmitForm from '@/components/SubmitForm';
import { getT } from '@/lib/i18n/server';

export const dynamic = 'force-dynamic';
export async function generateMetadata() {
  const t = getT();
  return { title: t('提交收录 / 认领 / 纠错'), robots: { index: false } };
}

type Props = { searchParams: { type?: string; channel?: string; url?: string } };

export default async function SubmitPage({ searchParams }: Props) {
  const type = ['ADD', 'CLAIM', 'CORRECTION'].includes(searchParams.type || '') ? searchParams.type! : 'ADD';
  const ch = searchParams.channel ? await db.channel.findUnique({ where: { id: searchParams.channel }, select: { id: true, title: true, handle: true, youtubeId: true } }) : null;
  const url = ch ? (ch.youtubeId ? `https://www.youtube.com/channel/${ch.youtubeId}` : ch.handle ? `https://www.youtube.com/${ch.handle}` : ch.title) : searchParams.url || '';
  const [countries, categories] = await Promise.all([countryOptions(), categoryOptions()]);
  const t = getT();
  return (
    <main className="wrap" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 340px', gap: 24, paddingTop: 32 }} >
      <SubmitForm key={`${type}:${ch?.id || ''}`} initialType={type as any} initialUrl={url} channel={ch ? { id: ch.id, title: ch.title } : null} countries={countries} categories={categories} />
      <aside className="card" style={{ padding: 24, alignSelf: 'start', fontSize: 14, lineHeight: 1.8 }}>
        <b style={{ fontSize: 16 }}>{t('收录规则')}</b>
        <ul style={{ paddingLeft: 18, margin: '10px 0 0' }} className="mute">
          <li>{t('订阅数 ≥ 5 万的公开频道可以收录')}</li>
          <li>{t('审核通过后下次周更（每周一）出现在榜单')}</li>
          <li>{t('认领：把验证码临时写进频道简介即可完成验证，认领后可修改国家与分类')}</li>
          <li>{t('纠错：国家、分类、AI 标注等信息有误时提交，审核通过后人工锁定，周更不会覆盖')}</li>
          <li>{t('审核结果会通过邮件通知你')}</li>
        </ul>
      </aside>
      <style>{`@media (max-width: 900px) { main.wrap { grid-template-columns: minmax(0,1fr) !important; } }`}</style>
    </main>
  );
}
