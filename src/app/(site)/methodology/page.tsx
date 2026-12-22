import Link from 'next/link';
import { pageMeta } from '@/lib/seo';
import { getT } from '@/lib/i18n/server';
import PageHead from '@/components/PageHead';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  return pageMeta('methodology', {}, '/methodology');
}

export default function MethodologyPage() {
  const t = getT();
  const items: [string, string][] = [
    [t('数据来源'), t('全部数字来自 YouTube Data API 的公开统计。不估算收入，也不推测观众画像。')],
    [t('收录标准'), t('公开订阅数达到 5 万的频道进入榜单。隐藏订阅数的频道可以收录，但不参与订阅排名。')],
    [t('更新频率'), t('每天更新一次。YouTube 只公开订阅数的前 3 位有效数字，所以大频道的增长是近似值，可能几周不变，也可能一次变化很多。')],
    [t('增长怎么算'), t('周增长是最新数值减去约 7 天前的数值，4 周增长对比约 28 天前。历史数据不足时显示「—」。')],
    [t('排名与名次变化'), t('按订阅数排名，相同时比较总播放。名次变化与 7 天前相比，只在当时已有数据的频道之间计算，新收录的频道不会造成其他频道掉名次。')],
    [t('广告与纠错'), t('广告不影响排名。发现信息有误时，可以在频道页点「纠错」，频道所有者也可以认领频道。')]
  ];
  return (
    <>
      <PageHead crumbs={<><Link href="/">{t('首页')}</Link> / {t('数据说明')}</>} title={t('数据来源与统计方法')} />
      <main className="wrap" style={{ paddingTop: 10 }}>
        <section className="card meth">
          {items.map(([k, v]) => (<div key={k}><h2>{k}</h2><p>{v}</p></div>))}
        </section>
      </main>
    </>
  );
}
