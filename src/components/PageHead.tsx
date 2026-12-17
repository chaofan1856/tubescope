/** 内页深色标题带（极光背景），下方内容可加 .overlap 浮在标题带上 */
export default function PageHead({ crumbs, title, sub, right, tone }: { crumbs?: React.ReactNode; title: React.ReactNode; sub?: React.ReactNode; right?: React.ReactNode; tone?: 'ai' | 'zh' }) {
  return (
    <section className={`hero page-head${tone ? ` t-${tone}` : ''}`}>
      <div className="wrap rise" style={{ position: 'relative', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: 20 }}>
        <div style={{ minWidth: 0 }}>
          {crumbs && <nav className="crumbs">{crumbs}</nav>}
          <h1>{title}</h1>
          {sub && <p>{sub}</p>}
        </div>
        {right}
      </div>
    </section>
  );
}
