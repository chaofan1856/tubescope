import { categoryOptions, countryOptions } from '@/lib/lists';
import { db } from '@/lib/db';
import ChannelsAdmin from '@/components/admin/ChannelsAdmin';

export const dynamic = 'force-dynamic';

export default async function Page() {
  const [countries, categories, cats] = await Promise.all([countryOptions(), categoryOptions(), db.category.findMany({ select: { id: true, slug: true } })]);
  const idBySlug = Object.fromEntries(cats.map((c) => [c.slug, c.id]));
  return <ChannelsAdmin countries={countries} categories={categories.map((c) => ({ value: idBySlug[c.value], label: c.label }))} />;
}
