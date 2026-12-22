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
    <nav aria-label={t('专题')} className="topic-sw">
      {items.map((i) => (
        <Link
          key={i.key}
          href={i.href}
          className={active === i.key ? 'on' : ''}
          aria-current={active === i.key ? 'page' : undefined}
        >
          {i.icon}
          {i.label}
        </Link>
      ))}
    </nav>
  );
}
