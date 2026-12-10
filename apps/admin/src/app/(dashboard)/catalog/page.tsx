import Link from 'next/link';
import { Suspense } from 'react';
import { Badge, Card, EmptyState, Loading, PageHeader, Table } from '@/components/ui';
import { requireAdmin } from '@/lib/auth';
import { throwIfError } from '@/lib/errors';
import { createClient } from '@/lib/supabase/server';
import { BrandForm, CategoryForm } from './forms';

export default function CatalogPage() {
  return (
    <>
      <PageHeader
        title="Catalog"
        description="Categories, their listing details (attributes), and brands. Changes show in the app right away."
      />
      <Suspense fallback={<Loading />}>
        <CatalogContent />
      </Suspense>
    </>
  );
}

async function CatalogContent() {
  await requireAdmin();
  const supabase = await createClient();
  const [categories, brands] = await Promise.all([
    supabase
      .from('categories')
      .select('id, slug, name, icon, sort_order, is_active, attributes:category_attributes(count), listings(count)')
      .order('sort_order')
      .order('name'),
    supabase.from('brands').select('id, name, is_active').order('name').limit(1000),
  ]);
  throwIfError(categories.error, 'categories');
  throwIfError(brands.error, 'brands');
  const categoryRows = categories.data ?? [];
  const brandRows = brands.data ?? [];

  return (
    <div className="flex flex-col gap-8">
      <section>
        <h2 className="mb-2 text-lg font-semibold">Categories</h2>
        <Table head={['Name', 'Slug', 'Icon', 'Order', 'Attributes', 'Listings', 'Status']}>
          {categoryRows.map((c) => (
            <tr key={c.id}>
              <td className="px-3 py-2">
                <Link href={`/catalog/${c.id}`} className="font-medium text-primary underline">
                  {c.name}
                </Link>
              </td>
              <td className="px-3 py-2 font-mono text-xs">{c.slug}</td>
              <td className="px-3 py-2">{c.icon}</td>
              <td className="px-3 py-2 tabular-nums">{c.sort_order}</td>
              <td className="px-3 py-2 tabular-nums">{c.attributes[0]?.count ?? 0}</td>
              <td className="px-3 py-2 tabular-nums">{c.listings[0]?.count ?? 0}</td>
              <td className="px-3 py-2">
                <Badge value={c.is_active ? 'active' : 'archived'} label={c.is_active ? 'Active' : 'Inactive'} />
              </td>
            </tr>
          ))}
        </Table>
        <Card className="mt-4">
          <h3 className="mb-3 text-sm font-semibold">Add a category</h3>
          <CategoryForm />
        </Card>
      </section>

      <section>
        <h2 className="mb-1 text-lg font-semibold">Brands</h2>
        <p className="mb-3 text-sm text-muted">
          Inactive brands can&apos;t be picked for new listings; existing listings keep them. Sellers can still type a
          brand that isn&apos;t listed.
        </p>
        <Card className="mb-4">
          <BrandForm />
        </Card>
        {brandRows.length === 0 ? (
          <EmptyState>No brands yet.</EmptyState>
        ) : (
          <div className="grid gap-2 md:grid-cols-2">
            {brandRows.map((b) => (
              <div key={b.id} className="rounded-lg border border-border bg-surface px-3 py-2">
                <BrandForm brand={b} />
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
