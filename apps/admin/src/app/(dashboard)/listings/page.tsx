import Image from 'next/image';
import Link from 'next/link';
import { Suspense } from 'react';
import {
  CONDITION_LABELS,
  formatPHP,
  LISTING_STATUSES,
  LISTING_STATUS_LABELS,
  type ListingCondition,
} from '@picklehub/shared';
import { ActionForm } from '@/components/ActionForm';
import {
  Badge,
  EmptyState,
  FilterBar,
  FilterSearch,
  FilterSelect,
  FilterSubmit,
  Loading,
  PageHeader,
  Pagination,
  Table,
} from '@/components/ui';
import { requireAdmin } from '@/lib/auth';
import { throwIfError } from '@/lib/errors';
import { formatDate, userLabel } from '@/lib/format';
import { ilikePattern, pageRange, param, parsePage, pickOption, type SearchParams } from '@/lib/params';
import { listingImageUrl } from '@/lib/supabase/env';
import { createClient } from '@/lib/supabase/server';
import { removeListing, restoreListing, setListingFeatured } from '../actions';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function ListingsPage({ searchParams }: PageProps<'/listings'>) {
  return (
    <>
      <PageHeader
        title="Listings"
        description="Remove listings that break the rules, restore them, and choose what's featured on Home."
      />
      <Suspense fallback={<Loading />}>
        <ListingsContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function ListingsContent({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireAdmin();
  const sp = await searchParams;
  const q = param(sp, 'q');
  const status = pickOption(param(sp, 'status'), LISTING_STATUSES);
  const featured = pickOption(param(sp, 'featured'), ['yes'] as const);
  const page = parsePage(param(sp, 'page'));
  const { from, to } = pageRange(page);

  const supabase = await createClient();
  let query = supabase
    .from('listings')
    .select(
      'id, title, status, condition, price_php, is_featured, removed_reason, published_at, created_at, seller_id, ' +
        'seller:profiles!listings_seller_id_fkey(username, display_name, status), category:categories(name), ' +
        'images:listing_images(storage_path, position)',
      { count: 'exact' },
    )
    // Drafts are private work in progress; admins only act on published listings.
    .neq('status', 'draft')
    .order('created_at', { ascending: false })
    .range(from, to);
  if (q) query = UUID.test(q) ? query.eq('id', q) : query.ilike('title', ilikePattern(q));
  if (status) query = query.eq('status', status);
  if (featured) query = query.eq('is_featured', true);

  const { data, error, count } = await query;
  throwIfError(error, 'listings');
  const rows = (data ?? []) as unknown as ListingRow[];

  return (
    <>
      <FilterBar>
        <FilterSearch label="Search" value={q} placeholder="Title or listing id" />
        <FilterSelect
          name="status"
          label="Status"
          value={status}
          options={[
            { value: '', label: 'Any published status' },
            ...LISTING_STATUSES.filter((s) => s !== 'draft').map((s) => ({
              value: s,
              label: LISTING_STATUS_LABELS[s],
            })),
          ]}
        />
        <FilterSelect
          name="featured"
          label="Featured"
          value={featured}
          options={[
            { value: '', label: 'All' },
            { value: 'yes', label: 'Featured only' },
          ]}
        />
        <FilterSubmit />
      </FilterBar>

      {rows.length === 0 ? (
        <EmptyState>No listings match these filters.</EmptyState>
      ) : (
        <Table head={['Listing', 'Seller', 'Price', 'Status', 'Published', 'Actions']}>
          {rows.map((l) => {
            const cover = [...l.images].sort((a, b) => a.position - b.position)[0];
            return (
              <tr key={l.id} className="align-top">
                <td className="px-3 py-2">
                  <div className="flex gap-3">
                    {cover ? (
                      <Image
                        src={listingImageUrl(cover.storage_path)}
                        alt=""
                        width={56}
                        height={56}
                        unoptimized
                        className="h-14 w-14 shrink-0 rounded object-cover"
                      />
                    ) : (
                      <div className="h-14 w-14 shrink-0 rounded bg-background" />
                    )}
                    <div>
                      <p className="font-medium">{l.title}</p>
                      <p className="text-xs text-muted">
                        {l.category?.name} · {CONDITION_LABELS[l.condition as ListingCondition]}
                      </p>
                      {l.removed_reason ? (
                        <p className="mt-1 text-xs text-danger">Removed: {l.removed_reason}</p>
                      ) : null}
                    </div>
                  </div>
                </td>
                <td className="px-3 py-2">
                  <Link href={`/users/${l.seller_id}`} className="text-primary underline">
                    {userLabel(l.seller)}
                  </Link>
                  {l.seller && l.seller.status !== 'active' ? (
                    <div className="mt-1">
                      <Badge value={l.seller.status} />
                    </div>
                  ) : null}
                </td>
                <td className="px-3 py-2 tabular-nums">{formatPHP(Number(l.price_php))}</td>
                <td className="px-3 py-2">
                  <div className="flex flex-col items-start gap-1">
                    <Badge value={l.status} />
                    {l.is_featured ? <Badge value="featured" label="Featured" /> : null}
                  </div>
                </td>
                <td className="px-3 py-2">{formatDate(l.published_at)}</td>
                <td className="px-3 py-2">
                  <div className="flex flex-col items-start gap-2">
                    {l.status === 'active' && !l.is_featured ? (
                      <ActionForm
                        action={setListingFeatured}
                        fields={{ id: l.id, featured: 'true' }}
                        label="Feature"
                        confirmLabel="Feature on Home"
                      />
                    ) : null}
                    {l.is_featured ? (
                      <ActionForm
                        action={setListingFeatured}
                        fields={{ id: l.id, featured: 'false' }}
                        label="Unfeature"
                        confirmLabel="Remove from Featured"
                      />
                    ) : null}
                    {l.status === 'removed' ? (
                      <ActionForm
                        action={restoreListing}
                        fields={{ id: l.id }}
                        label="Restore"
                        tone="primary"
                        reasonLabel="Note for the audit log"
                        description="It goes back to the state it was in before it was removed. The seller is notified."
                      />
                    ) : (
                      <ActionForm
                        action={removeListing}
                        fields={{ id: l.id }}
                        label="Remove"
                        tone="danger"
                        reasonLabel="Reason (shown to the seller)"
                        description="The listing is hidden from everyone but the seller, and pending offers are cancelled."
                      />
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </Table>
      )}
      <Pagination path="/listings" params={{ q, status, featured }} page={page} total={count ?? 0} />
    </>
  );
}

type ListingRow = {
  id: string;
  title: string;
  status: string;
  condition: string;
  price_php: number;
  is_featured: boolean;
  removed_reason: string | null;
  published_at: string | null;
  created_at: string;
  seller_id: string;
  seller: { username: string | null; display_name: string | null; status: string } | null;
  category: { name: string } | null;
  images: { storage_path: string; position: number }[];
};
