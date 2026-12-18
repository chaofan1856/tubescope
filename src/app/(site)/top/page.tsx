import Link from 'next/link';
import { pageMeta } from '@/lib/seo';
import { getT } from '@/lib/i18n/server';
import { categoryLabel, countryLabel } from '@/lib/i18n';
import { languageLabel, topIndex, TOP_INDEX_MIN } from '@/lib/top';
import PageHead from '@/components/PageHead';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  return pageMeta('topIndex', {}, '/top');
}

export default async function TopIndexPage() {
  const t = getT();
  const lang = t.lang;
  const loc = lang === 'en' ? 'en-US' : 'zh-CN';
  const ix = await topIndex();
  const num = (n: number) => n.toLocaleString(loc);
  const tops = ix.categories.filter((c) => !c.parentId);
  const kids = (id: number) => ix.categories.filter((c) => c.parentId === id);
  const combos = ix.combos.slice(0, 60);

  const Links = ({ items }: { items: { href: string; label: string; n: number }[] }) => (
    <div className="top-links">
      {items.map((l) => (
        <Link key={l.href} href={l.href} className={l.n < TOP_INDEX_MIN ? 'thin' : undefined}>
          <span>{l.label}</span>
          <b className="num">{num(l.n)}</b>
        </Link>
      ))}
    </div>
  );

  return (
    <>
      <PageHead
        crumbs={<Link href="/">{t('首页')}</Link>}
        title={t('榜单大全')}
        sub={t('按国家、分类、语言以及国家 × 分类组合浏览 YouTube 博主排行榜。数字为收录的频道数。')}
      />
      <main className="wrap" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        <section className="card panel overlap rise">
          <h2 className="h2" style={{ fontSize: 18 }}>{t('按国家/地区')}</h2>
          <Links items={ix.countries.map((c) => ({ href: c.href, label: countryLabel(c.code, c.name, lang), n: c.n }))} />
        </section>

        <div className="dash-2">
          <section className="card panel rise">
            <h2 className="h2" style={{ fontSize: 18 }}>{t('按分类')}</h2>
            {tops.map((c) => (
              <div key={c.id} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <Links items={[{ href: c.href, label: categoryLabel(c, lang), n: c.n }, ...kids(c.id).map((k) => ({ href: k.href, label: `› ${categoryLabel(k, lang)}`, n: k.n }))]} />
              </div>
            ))}
          </section>
          <section className="card panel rise">
            <h2 className="h2" style={{ fontSize: 18 }}>{t('按语言')}</h2>
            <Links items={ix.languages.map((l) => ({ href: l.href, label: languageLabel(l.key, lang), n: l.n }))} />
          </section>
        </div>

        {combos.length > 0 && (
          <section className="card panel rise">
            <h2 className="h2" style={{ fontSize: 18 }}>{t('热门国家 × 分类')}</h2>
            <Links items={combos.map((c) => ({ href: c.href, label: `${countryLabel(c.code, c.countryName, lang)} · ${categoryLabel(c.cat, lang)}`, n: c.n }))} />
          </section>
        )}
      </main>
    </>
  );
}
