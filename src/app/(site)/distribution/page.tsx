import Link from 'next/link';
import { db } from '@/lib/db';
import { pageMeta } from '@/lib/seo';
import BarList from '@/components/BarList';
import { getT } from '@/lib/i18n/server';
import { categoryLabel, countryLabel } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  return pageMeta('distribution', {}, '/distribution');
}

const TIERS: [string, number, number | null, string][] = [
  ['5万–10万', 50_000, 100_000, '50k'],
  ['10万–100万', 100_000, 1_000_000, '100k'],
  ['100万–1000万', 1_000_000, 10_000_000, '1m'],
  ['1000万–1亿', 10_000_000, 100_000_000, '10m'],
  ['1亿以上', 100_000_000, null, '100m']
];

export default async function DistributionPage() {
  const t = getT();
  const num = (n: number) => n.toLocaleString(t.lang === 'en' ? 'en-US' : 'zh-CN');
  const active = { status: 'ACTIVE' as const };
  const [total, unknownCountry, hidden, byCountry, countries, cats, byCat, tiers] = await Promise.all([
    db.channel.count({ where: active }),
    db.channel.count({ where: { ...active, countryCode: null } }),
    db.channel.count({ where: { ...active, hiddenSubscriberCount: true } }),
    db.channel.groupBy({ by: ['countryCode'], where: { ...active, countryCode: { not: null } }, _count: true }),
    db.country.findMany(),
    db.category.findMany({ include: { children: { select: { id: true } } }, where: { parentId: null }, orderBy: { sort: 'asc' } }),
    db.channel.groupBy({ by: ['categoryId'], where: active, _count: true }),
    Promise.all(TIERS.map(([, min, max]) => db.channel.count({ where: { ...active, subscriberCount: { gte: BigInt(min), ...(max ? { lt: BigInt(max) } : {}) } } })))
  ]);
  const cname = Object.fromEntries(countries.map((c) => [c.code, c.name]));
  const countryItems = byCountry
    .map((r) => ({ label: countryLabel(r.countryCode, cname[r.countryCode!], t.lang), value: r._count, href: `/rank?country=${r.countryCode}` }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 20);
  const catItems = cats
    .map((c) => {
      const ids = [c.id, ...c.children.map((x) => x.id)];
      return { label: categoryLabel(c, t.lang), value: byCat.filter((r) => r.categoryId !== null && ids.includes(r.categoryId)).reduce((s, r) => s + r._count, 0), href: `/rank?cat=${c.slug}` };
    })
    .sort((a, b) => b.value - a.value);
  const tierItems = TIERS.map(([label, , , key], i) => ({ label: t(label), value: tiers[i], href: `/rank?range=${key}` }));

  return (
    <main className="wrap" style={{ display: 'flex', flexDirection: 'column', gap: 24, paddingTop: 28 }}>
      <header className="rise">
        <h1 className="h1" style={{ fontSize: 34 }}>{t('数据分布')}</h1>
        <p className="sub">{t('当前收录 {n} 个频道（订阅 ≥5 万）；点击任一行查看对应榜单', { n: num(total) })}</p>
      </header>

      <section className="card rise grid-4" style={{ gap: 0 }}>
        {[
          [t('收录频道'), total],
          [t('已识别国家'), total - unknownCountry],
          [t('未知国家'), unknownCountry],
          [t('隐藏订阅数'), hidden]
        ].map(([a, b], i) => (
          <div key={a as string} style={{ padding: '20px 24px', borderLeft: i ? '1px solid #EEF0F4' : 0 }}>
            <div className="mute" style={{ fontSize: 13 }}>{a}</div>
            <div className="big">{num(b as number)}</div>
          </div>
        ))}
      </section>

      <section className="card rise" style={{ padding: 24 }}>
        <h2 className="h2">{t('按订阅层级')}</h2>
        <p className="sub" style={{ marginBottom: 18 }}>{t('越往头部数量越少，呈长尾分布')}</p>
        <BarList items={tierItems} color="#FF5A36" lang={t.lang} />
      </section>

      <div className="grid-2">
        <section className="card rise" style={{ padding: 24 }}>
          <h2 className="h2">{t('按国家/地区（前 20）')}</h2>
          <p className="sub" style={{ marginBottom: 18 }}>
            {t('频道国家取自频道自填信息，约四分之一未填写，归入')}<Link href="/rank?country=unknown">{t('「未知国家」')}</Link>
          </p>
          <BarList items={countryItems} lang={t.lang} />
        </section>
        <section className="card rise" style={{ padding: 24 }}>
          <h2 className="h2">{t('按分类')}</h2>
          <p className="sub" style={{ marginBottom: 18 }}>{t('一级分类，含其二级分类')}</p>
          <BarList items={catItems} color="#0E9F9A" lang={t.lang} />
        </section>
      </div>
    </main>
  );
}
