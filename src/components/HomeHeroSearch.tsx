'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import { useT } from './LangProvider';

export default function HomeHeroSearch() {
  const t = useT();
  const router = useRouter();
  const [q, setQ] = useState('');
  const go = () => q.trim() && router.push(`/search?q=${encodeURIComponent(q.trim())}`);
  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        go();
      }}
      style={{ display: 'flex', alignItems: 'center', gap: 8, height: 64, padding: '0 8px 0 20px', borderRadius: 18, background: '#fff', boxShadow: '0 24px 48px -20px rgba(8,14,80,.55)', color: '#6B7285', maxWidth: 600 }}
    >
      <SearchOutlined />
      <input
        type="search"
        aria-label={t('搜索频道')}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={t('搜索频道名、@handle 或粘贴频道链接')}
        style={{ flex: 1, minWidth: 0, border: 0, outline: 0, font: 'inherit', fontSize: 16, color: '#0E1222', background: 'none' }}
      />
      <Button htmlType="submit" type="primary" size="large" style={{ background: '#FF5A36', height: 48, borderRadius: 13, paddingInline: 24 }}>
        {t('搜索')}
      </Button>
    </form>
  );
}
