import Link from 'next/link';
import { Suspense } from 'react';
import { ActionForm } from '@/components/ActionForm';
import {
  Badge,
  EmptyState,
  FilterBar,
  FilterSelect,
  FilterSubmit,
  Loading,
  PageHeader,
  Pagination,
  Table,
} from '@/components/ui';
import { requireAdmin } from '@/lib/auth';
import { throwIfError } from '@/lib/errors';
import { formatDateTime, userLabel } from '@/lib/format';
import { pageRange, param, parsePage, pickOption, type SearchParams } from '@/lib/params';
import { createClient } from '@/lib/supabase/server';
import { setReviewStatus } from '../actions';

const STATUSES = ['published', 'hidden'] as const;
const RATINGS = ['1', '2', '3', '4', '5'] as const;

export default function ReviewsPage({ searchParams }: PageProps<'/reviews'>) {
  return (
    <>
      <PageHeader
        title="Reviews"
        description="Hide reviews that break the guidelines. Hidden reviews stop counting towards a user's rating."
      />
      <Suspense fallback={<Loading />}>
        <ReviewsContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function ReviewsContent({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireAdmin();
  const sp = await searchParams;
  const status = pickOption(param(sp, 'status'), STATUSES);
  const rating = pickOption(param(sp, 'rating'), RATINGS);
  const page = parsePage(param(sp, 'page'));
  const { from, to } = pageRange(page);

  const supabase = await createClient();
  let query = supabase
    .from('reviews')
    .select(
      'id, rating, comment, status, hidden_reason, listing_title, created_at, reviewer_id, reviewee_id, ' +
        'reviewer:profiles!reviews_reviewer_id_fkey(username, display_name), reviewee:profiles!reviews_reviewee_id_fkey(username, display_name)',
      { count: 'exact' },
    )
    .order('created_at', { ascending: false })
    .range(from, to);
  if (status) query = query.eq('status', status);
  if (rating) query = query.eq('rating', Number(rating));

  const { data, error, count } = await query;
  throwIfError(error, 'reviews');
  const rows = (data ?? []) as unknown as ReviewRow[];

  return (
    <>
      <FilterBar>
        <FilterSelect
          name="status"
          label="Status"
          value={status}
          options={[
            { value: '', label: 'Any status' },
            { value: 'published', label: 'Published' },
            { value: 'hidden', label: 'Hidden' },
          ]}
        />
        <FilterSelect
          name="rating"
          label="Rating"
          value={rating}
          options={[{ value: '', label: 'Any rating' }, ...RATINGS.map((r) => ({ value: r, label: `${r} ★` }))]}
        />
        <FilterSubmit />
      </FilterBar>

      {rows.length === 0 ? (
        <EmptyState>No reviews match these filters.</EmptyState>
      ) : (
        <Table head={['Rating', 'Review', 'From → about', 'Date', 'Status', 'Actions']}>
          {rows.map((r) => (
            <tr key={r.id} className="align-top">
              <td className="px-3 py-2 tabular-nums">{r.rating} ★</td>
              <td className="max-w-md px-3 py-2">
                <p className="text-xs text-muted">{r.listing_title}</p>
                <p className="whitespace-pre-wrap">{r.comment ?? '—'}</p>
                {r.hidden_reason ? <p className="mt-1 text-xs text-danger">Hidden: {r.hidden_reason}</p> : null}
              </td>
              <td className="px-3 py-2">
                <Link href={`/users/${r.reviewer_id}`} className="text-primary underline">
                  {userLabel(r.reviewer)}
                </Link>
                {' → '}
                <Link href={`/users/${r.reviewee_id}`} className="text-primary underline">
                  {userLabel(r.reviewee)}
                </Link>
              </td>
              <td className="px-3 py-2">{formatDateTime(r.created_at)}</td>
              <td className="px-3 py-2">
                <Badge value={r.status} />
              </td>
              <td className="px-3 py-2">
                {r.status === 'published' ? (
                  <ActionForm
                    action={setReviewStatus}
                    fields={{ id: r.id, status: 'hidden' }}
                    label="Hide"
                    tone="danger"
                    reasonLabel="Reason (sent to the reviewer)"
                  />
                ) : (
                  <ActionForm
                    action={setReviewStatus}
                    fields={{ id: r.id, status: 'published' }}
                    label="Republish"
                    reasonLabel="Note for the audit log"
                  />
                )}
              </td>
            </tr>
          ))}
        </Table>
      )}
      <Pagination path="/reviews" params={{ status, rating }} page={page} total={count ?? 0} />
    </>
  );
}

type Who = { username: string | null; display_name: string | null } | null;
type ReviewRow = {
  id: string;
  rating: number;
  comment: string | null;
  status: string;
  hidden_reason: string | null;
  listing_title: string;
  created_at: string;
  reviewer_id: string;
  reviewee_id: string;
  reviewer: Who;
  reviewee: Who;
};
