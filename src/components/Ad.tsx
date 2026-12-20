// 广告位（服务端组件）：有在投广告时展示广告主素材，没有时显示"招商中"占位
import { AdBar, AdSlot, MegaIcon } from './Bits';
import AdImp from './AdImp';
import { AdSlotKey, pickAd, slotInfo } from '@/lib/ads';
import { Lang, translate } from '@/lib/i18n';

const ratio = (s: string) => s.replace('×', ' / ');

export default async function AdSpot({ slot, lang = 'zh', style }: { slot: AdSlotKey; lang?: Lang; style?: React.CSSProperties }) {
  const info = slotInfo(slot)!;
  const tr = (k: string) => translate(lang, k);
  const ad = await pickAd(slot, lang);

  if (!ad) {
    if (info.variant === 'bar') return <AdBar lang={lang} />;
    return <AdSlot name={tr(info.name)} size={info.size} lang={lang} variant={info.variant} style={style} />;
  }

  const link = { href: `/api/ad/click/${ad.id}`, target: '_blank', rel: 'sponsored noopener nofollow' } as const;
  const label = `${tr('广告')} · ${ad.advertiser || ad.title}`;

  if (ad.imageId) {
    const [w] = info.size.split('×');
    const vars = {
      '--ar': ratio(info.size),
      '--ar-m': info.mobile ? ratio(info.mobile) : ratio(info.size),
      ...(info.variant === 'banner' || info.variant === 'bar' ? { '--mw': `${w}px` } : {})
    } as React.CSSProperties;
    const creative = (
      <a {...link} className={`ad-live ad-live-${info.variant}${ad.mobileImageId ? ' has-m' : ''}`} style={{ ...vars, ...(info.variant === 'bar' ? {} : style) }} aria-label={label}>
        <picture>
          {ad.mobileImageId && <source media="(max-width: 760px)" srcSet={`/api/ad/img/${ad.mobileImageId}`} />}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/ad/img/${ad.imageId}`} alt={ad.title} loading={info.variant === 'bar' ? 'eager' : 'lazy'} decoding="async" />
        </picture>
        <span className="ad-label">{tr('广告')}</span>
        <AdImp id={ad.id} />
      </a>
    );
    if (info.variant === 'bar')
      return (
        <div className="ad-bar ad-bar-img" role="complementary" aria-label={tr('广告')}>
          <div className="wrap">{creative}</div>
        </div>
      );
    return creative;
  }

  const cta = ad.cta || tr('了解更多');
  if (info.variant === 'bar')
    return (
      <div className="ad-bar" role="complementary" aria-label={tr('广告')}>
        <a {...link} className="wrap ad-bar-in" aria-label={label}>
          <span className="ad-bar-tag">AD</span>
          <span className="ad-bar-txt">
            <b>{ad.title}</b>
            {ad.subtitle && <span className="only-d"> · {ad.subtitle}</span>}
          </span>
          <span className="ad-bar-cta">
            {cta} <span aria-hidden="true">→</span>
          </span>
          <AdImp id={ad.id} />
        </a>
      </div>
    );

  return (
    <a {...link} className={`ad-slot ad-${info.variant} ad-sponsored`} style={style} aria-label={label}>
      <span className="ad-label">{tr('广告')}</span>
      <span className="ad-ic">{ad.advertiser ? <b className="ad-ini">{Array.from(ad.advertiser)[0].toUpperCase()}</b> : <MegaIcon size={info.variant === 'rect' ? 28 : 22} />}</span>
      <span className="ad-body">
        <span className="ad-eyebrow">{ad.advertiser || tr('赞助')}</span>
        <b>{ad.title}</b>
        {ad.subtitle && <small>{ad.subtitle}</small>}
      </span>
      <span className="ad-cta">
        {cta} <span aria-hidden="true">→</span>
      </span>
      <AdImp id={ad.id} />
    </a>
  );
}
