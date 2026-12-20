import { permanentRedirect } from 'next/navigation';

// 网站已全部免费，原「会员方案」页改为广告投放页
export default function PricingPage() {
  permanentRedirect('/advertise');
}
