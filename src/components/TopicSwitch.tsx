'use client';
import Link from 'next/link';
import { RobotOutlined, GlobalOutlined } from '@ant-design/icons';
import { useT } from './LangProvider';

/** 专题切换：AI 博主 / 中文博主 放在一起 */
export default function TopicSwitch({ active }: { active: 'ai' | 'chinese' }) {
  const t = useT();
  const items = [
    { key: 'ai', href: '/ai', label: t('AI 博主'), icon: <RobotOutlined /> },
    { key: 'chinese', href: '/chinese', label: t('中文博主'), icon: <GlobalOutlined /> }
  ];
  return (
    <nav aria-label={t('专题')} style={{ display: 'inline-flex', gap: 4, padding: 4, borderRadius: 999, background: 'rgba(255,255,255,.1)', border: '1px solid rgba(255,255,255,.18)' }}>
      {items.map((i) => (
        <Link
          key={i.key}
          href={i.href}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 14px', borderRadius: 999, fontSize: 13, fontWeight: 700, color: active === i.key ? '#0E1222' : '#fff', background: active === i.key ? '#fff' : 'transparent' }}
        >
          {i.icon}
          {i.label}
        </Link>
      ))}
    </nav>
  );
}
