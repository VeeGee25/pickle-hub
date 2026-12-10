import Link from 'next/link';
import { Suspense } from 'react';
import {
  formatPHP,
  TRANSACTION_METHOD_LABELS,
  TRANSACTION_STATUS_LABELS,
  type TransactionMethod,
  type TransactionStatus,
} from '@picklehub/shared';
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
import { resolveDeal } from '../actions';

const VIEWS = ['disputed', 'open', 'completed', 'cancelled', 'all'] as const;
const OPEN: TransactionStatus[] = ['reserved', 'arrangement_pending'];

export default function DealsPage({ searchParams }: PageProps<'/deals'>) {
  return (
    <>
      <PageHeader
        title="Deals & disputes"
        description="A disputed deal is on hold until you close it. You can also close an open deal that is stuck, for example after a suspension."
      />
      <Suspense fallback={<Loading />}>
        <DealsContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function DealsContent({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireAdmin();
  const sp = await searchParams;
  const view = pickOption(param(sp, 'status'), VIEWS, 'disputed');
  const page = parsePage(param(sp, 'page'));
  const { from, to } = pageRange(page);

  const supabase = await createClient();
  let query = supabase
    .from('transactions')
    .select(
      'id, status, agreed_price_php, method, meetup_details, meetup_at, buyer_confirmed_at, seller_confirmed_at, ' +
        'dispute_reason, disputed_by, cancel_reason, created_at, updated_at, completed_at, buyer_id, seller_id, listing_id, ' +
        'listing:listings(title, status), buyer:profiles!transactions_buyer_id_fkey(username, display_name, status), ' +
        'seller:profiles!transactions_seller_id_fkey(username, display_name, status)',
      { count: 'exact' },
    )
    .order('updated_at', { ascending: view === 'disputed' || view === 'open' })
    .range(from, to);
  if (view === 'open') query = query.in('status', OPEN);
  else if (view !== 'all') query = query.eq('status', view);

  const { data, error, count } = await query;
  throwIfError(error, 'deals');
  const rows = (data ?? []) as unknown as DealRow[];

  return (
    <>
      <FilterBar>
        <FilterSelect
          name="status"
          label="Show"
          value={view}
          options={[
            { value: 'disputed', label: 'Disputed' },
            { value: 'open', label: 'Open (reserved or arranging)' },
            { value: 'completed', label: 'Completed' },
            { value: 'cancelled', label: 'Cancelled' },
            { value: 'all', label: 'All' },
          ]}
        />
        <FilterSubmit />
      </FilterBar>

      {rows.length === 0 ? (
        <EmptyState>
          {view === 'disputed' ? 'No disputes. Nothing is on hold.' : 'No deals match this filter.'}
        </EmptyState>
      ) : (
        <Table head={['Deal', 'Buyer', 'Seller', 'Status', 'Details', 'Actions']}>
          {rows.map((t) => {
            const closable = t.status === 'disputed' || OPEN.includes(t.status);
            const disputedBy = t.disputed_by === t.buyer_id ? 'buyer' : t.disputed_by === t.seller_id ? 'seller' : null;
            return (
              <tr key={t.id} className="align-top">
                <td className="px-3 py-2">
                  <p className="font-medium">
                    <Link href={`/listings?q=${t.listing_id}`} className="text-primary underline">
                      {t.listing?.title ?? 'Listing'}
                    </Link>
                  </p>
                  <p className="tabular-nums">{formatPHP(Number(t.agreed_price_php))}</p>
                  <p className="text-xs text-muted">Started {formatDateTime(t.created_at)}</p>
                </td>
                <td className="px-3 py-2">
                  <Person id={t.buyer_id} who={t.buyer} confirmed={t.buyer_confirmed_at} />
                </td>
                <td className="px-3 py-2">
                  <Person id={t.seller_id} who={t.seller} confirmed={t.seller_confirmed_at} />
                </td>
                <td className="px-3 py-2">
                  <Badge value={t.status} label={TRANSACTION_STATUS_LABELS[t.status]} />
                  <p className="mt-1 text-xs text-muted">Updated {formatDateTime(t.updated_at)}</p>
                </td>
                <td className="max-w-sm px-3 py-2 text-sm">
                  {t.dispute_reason ? (
                    <p>
                      <span className="font-medium text-danger">
                        Problem reported{disputedBy ? ` by the ${disputedBy}` : ''}:
                      </span>{' '}
                      <span className="whitespace-pre-wrap">{t.dispute_reason}</span>
                    </p>
                  ) : null}
                  {t.method ? (
                    <p className="text-muted">
                      {TRANSACTION_METHOD_LABELS[t.method]}
                      {t.meetup_at ? ` · ${formatDateTime(t.meetup_at)}` : ''}
                      {t.meetup_details ? ` · ${t.meetup_details}` : ''}
                    </p>
                  ) : null}
                  {t.cancel_reason ? <p className="text-muted">Cancelled: {t.cancel_reason}</p> : null}
                  {t.completed_at ? <p className="text-muted">Completed {formatDateTime(t.completed_at)}</p> : null}
                </td>
                <td className="px-3 py-2">
                  {closable ? (
                    <div className="flex flex-col items-start gap-2">
                      <ActionForm
                        action={resolveDeal}
                        fields={{ id: t.id, outcome: 'completed' }}
                        label="Close as completed"
                        tone="primary"
                        reasonLabel="Note (sent to both people)"
                        description="The listing is marked sold and both people can review each other."
                      />
                      <ActionForm
                        action={resolveDeal}
                        fields={{ id: t.id, outcome: 'cancelled' }}
                        label="Cancel deal"
                        tone="danger"
                        reasonLabel="Note (sent to both people)"
                        description="A reserved listing goes back on sale."
                      />
                    </div>
                  ) : (
                    <span className="text-xs text-muted">Closed</span>
                  )}
                </td>
              </tr>
            );
          })}
        </Table>
      )}
      <Pagination path="/deals" params={{ status: view }} page={page} total={count ?? 0} />
    </>
  );
}

function Person({ id, who, confirmed }: { id: string; who: Who; confirmed: string | null }) {
  return (
    <div className="flex flex-col items-start gap-1">
      <Link href={`/users/${id}`} className="text-primary underline">
        {userLabel(who)}
      </Link>
      {who && who.status !== 'active' ? <Badge value={who.status ?? 'deleted'} /> : null}
      <span className="text-xs text-muted">
        {confirmed ? `Confirmed ${formatDateTime(confirmed)}` : 'Not confirmed'}
      </span>
    </div>
  );
}

type Who = { username: string | null; display_name: string | null; status?: string } | null;
type DealRow = {
  id: string;
  status: TransactionStatus;
  agreed_price_php: number;
  method: TransactionMethod | null;
  meetup_details: string | null;
  meetup_at: string | null;
  buyer_confirmed_at: string | null;
  seller_confirmed_at: string | null;
  dispute_reason: string | null;
  disputed_by: string | null;
  cancel_reason: string | null;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
  buyer_id: string;
  seller_id: string;
  listing_id: string;
  listing: { title: string; status: string } | null;
  buyer: Who;
  seller: Who;
};
