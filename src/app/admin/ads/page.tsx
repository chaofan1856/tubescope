import AdsAdmin from '@/components/admin/AdsAdmin';
import { AD_SLOTS } from '@/lib/ads';

export default function Page() {
  return <AdsAdmin slots={AD_SLOTS.map((s) => ({ ...s }))} />;
}
