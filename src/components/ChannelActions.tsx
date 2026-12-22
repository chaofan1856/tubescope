'use client';
import Link from 'next/link';
import { Button, Space } from 'antd';
import { SwapOutlined, YoutubeOutlined } from '@ant-design/icons';
import { FavoriteButton } from './RankTable';
import { useT } from './LangProvider';

export default function ChannelActions({ id, youtubeId, handle, favorite, loggedIn, claimed = false, mine = false }: { id: string; youtubeId: string | null; handle: string | null; favorite: boolean; loggedIn: boolean; claimed?: boolean; mine?: boolean }) {
  const t = useT();
  const yt = youtubeId ? `https://www.youtube.com/channel/${youtubeId}` : handle ? `https://www.youtube.com/${handle}` : null;
  return (
    <Space wrap>
      {yt && (
        <Button icon={<YoutubeOutlined />} href={yt} target="_blank" rel="noopener noreferrer">
          {t('在 YouTube 打开')}
        </Button>
      )}
      <Link href={`/compare?ids=${id}`} prefetch={false}>
        <Button icon={<SwapOutlined />}>{t('对比')}</Button>
      </Link>
      <Link href={`/submit?type=CORRECTION&channel=${id}`}>
        <Button type={mine ? 'primary' : 'default'}>{mine ? t('修改频道信息') : t('纠错')}</Button>
      </Link>
      {!claimed && (
        <Link href={`/submit?type=CLAIM&channel=${id}`}>
          <Button type="primary">{t('认领频道')}</Button>
        </Link>
      )}
      <FavoriteButton channelId={id} initial={favorite} loggedIn={loggedIn} />
    </Space>
  );
}
