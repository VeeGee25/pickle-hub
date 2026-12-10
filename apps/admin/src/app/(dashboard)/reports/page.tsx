import Link from 'next/link';
import { Suspense } from 'react';
import { REPORT_REASONS, REPORT_REASON_LABELS, type ReportReason } from '@picklehub/shared';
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
import { reportTargetType } from './target';

const VIEWS = ['queue', 'resolved', 'dismissed', 'all'] as const;
const TARGETS = ['listing', 'user', 'conversation', 'review'] as const;

export default function ReportsPage({ searchParams }: PageProps<'/reports'>) {
  return (
    <>
      <PageHeader
        title="Reports"
        description="Reports from users about listings, accounts, chats and reviews. Oldest first in the queue."
      />
      <Suspense fallback={<Loading />}>
        <ReportsContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function ReportsContent({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireAdmin();
  const sp = await searchParams;
  const view = pickOption(param(sp, 'view'), VIEWS, 'queue');
  const reason = pickOption(param(sp, 'reason'), REPORT_REASONS);
  const target = pickOption(param(sp, 'target'), TARGETS);
  const page = parsePage(param(sp, 'page'));
  const { from, to } = pageRange(page);

  const supabase = await createClient();
  let query = supabase
    .from('reports')
    .select(
      'id, reason, details, status, created_at, listing_id, reported_user_id, conversation_id, review_id, ' +
        'reporter:profiles!reports_reporter_id_fkey(username, display_name)',
      { count: 'exact' },
    )
    .order('created_at', { ascending: view === 'queue' })
    .range(from, to);
  if (view === 'queue') query = query.in('status', ['open', 'reviewing']);
  else if (view !== 'all') query = query.eq('status', view);
  if (reason) query = query.eq('reason', reason);
  if (target) query = query.not(`${target === 'user' ? 'reported_user' : target}_id`, 'is', null);

  const { data, error, count } = await query;
  throwIfError(error, 'reports');
  const rows = (data ?? []) as unknown as ReportRow[];

  return (
    <>
      <FilterBar>
        <FilterSelect
          name="view"
          label="Show"
          value={view}
          options={[
            { value: 'queue', label: 'Queue (open and reviewing)' },
            { value: 'resolved', label: 'Resolved' },
            { value: 'dismissed', label: 'Dismissed' },
            { value: 'all', label: 'All' },
          ]}
        />
        <FilterSelect
          name="reason"
          label="Reason"
          value={reason}
          options={[
            { value: '', label: 'Any reason' },
            ...REPORT_REASONS.map((r) => ({ value: r, label: REPORT_REASON_LABELS[r] })),
          ]}
        />
        <FilterSelect
          name="target"
          label="About"
          value={target}
          options={[
            { value: '', label: 'Anything' },
            { value: 'listing', label: 'Listings' },
            { value: 'user', label: 'Users' },
            { value: 'conversation', label: 'Chats' },
            { value: 'review', label: 'Reviews' },
          ]}
        />
        <FilterSubmit />
      </FilterBar>

      {rows.length === 0 ? (
        <EmptyState>
          {view === 'queue' ? 'The queue is empty. Nothing needs review.' : 'No reports match these filters.'}
        </EmptyState>
      ) : (
        <Table head={['Reason', 'About', 'Details', 'Reported by', 'Filed', 'Status']}>
          {rows.map((r) => (
            <tr key={r.id} className="align-top hover:bg-background">
              <td className="px-3 py-2">
                <Link href={`/reports/${r.id}`} className="font-medium text-primary underline">
                  {REPORT_REASON_LABELS[r.reason as ReportReason]}
                </Link>
              </td>
              <td className="px-3 py-2">{reportTargetType(r).label}</td>
              <td className="max-w-sm px-3 py-2 text-muted">
                <p className="line-clamp-2">{r.details ?? '—'}</p>
              </td>
              <td className="px-3 py-2">{userLabel(r.reporter)}</td>
              <td className="px-3 py-2">{formatDateTime(r.created_at)}</td>
              <td className="px-3 py-2">
                <Badge value={r.status} />
              </td>
            </tr>
          ))}
        </Table>
      )}
      <Pagination path="/reports" params={{ view, reason, target }} page={page} total={count ?? 0} />
    </>
  );
}

type ReportRow = {
  id: string;
  reason: string;
  details: string | null;
  status: string;
  created_at: string;
  listing_id: string | null;
  reported_user_id: string | null;
  conversation_id: string | null;
  review_id: string | null;
  reporter: { username: string | null; display_name: string | null } | null;
};
