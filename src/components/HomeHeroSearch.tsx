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
      className="hero-search"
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
      <Button htmlType="submit" type="primary" style={{ height: 40, borderRadius: 10, paddingInline: 22 }}>
        {t('搜索')}
      </Button>
    </form>
  );
}
