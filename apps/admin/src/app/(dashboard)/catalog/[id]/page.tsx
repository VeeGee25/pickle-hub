import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { ActionForm } from '@/components/ActionForm';
import { Card, Loading, PageHeader } from '@/components/ui';
import { requireAdmin } from '@/lib/auth';
import { throwIfError } from '@/lib/errors';
import { createClient } from '@/lib/supabase/server';
import { deleteAttribute } from '../../actions';
import { AttributeForm, CategoryForm } from '../forms';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function CategoryPage({ params }: PageProps<'/catalog/[id]'>) {
  return (
    <Suspense fallback={<Loading />}>
      <CategoryContent params={params} />
    </Suspense>
  );
}

async function CategoryContent({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const supabase = await createClient();
  const { data: category, error } = await supabase
    .from('categories')
    .select('id, slug, name, icon, sort_order, is_active, attributes:category_attributes(*)')
    .eq('id', id)
    .order('sort_order', { referencedTable: 'category_attributes' })
    .maybeSingle();
  throwIfError(error, 'the category');
  if (!category) notFound();

  return (
    <>
      <PageHeader title={category.name} description="Edit the category and the details sellers fill in for it.">
        <Link href="/catalog" className="text-sm text-primary underline">
          ← Catalog
        </Link>
      </PageHeader>

      <Card>
        <CategoryForm category={category} />
      </Card>

      <h2 className="mb-1 mt-8 text-lg font-semibold">Attributes</h2>
      <p className="mb-3 text-sm text-muted">
        A new required attribute applies when a seller next edits a listing in this category. An attribute can only be
        deleted while no listing has a value for it.
      </p>
      <div className="flex flex-col gap-4">
        {category.attributes.map((a) => (
          <Card key={a.id}>
            <AttributeForm categoryId={category.id} attribute={a} />
            <div className="mt-3 border-t border-border pt-3">
              <ActionForm action={deleteAttribute} fields={{ id: a.id }} label="Delete attribute" tone="danger" />
            </div>
          </Card>
        ))}
        <Card>
          <h3 className="mb-3 text-sm font-semibold">Add an attribute</h3>
          <AttributeForm categoryId={category.id} />
        </Card>
      </div>
    </>
  );
}
