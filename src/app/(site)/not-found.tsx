import Link from 'next/link';
import { getT } from '@/lib/i18n/server';

export default function NotFound() {
  const t = getT();
  return (
    <main className="wrap" style={{ textAlign: 'center', paddingTop: 96, paddingBottom: 64 }}>
      <div className="big" style={{ fontSize: 64, color: '#2438E8' }}>404</div>
      <p className="mute">{t('页面不存在，或者这个频道已经下榜')}</p>
      <Link href="/rank" style={{ fontWeight: 600 }}>
        {t('去排行榜')} <span className="arrow">→</span>
      </Link>
    </main>
  );
}
