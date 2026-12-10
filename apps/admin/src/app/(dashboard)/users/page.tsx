import Link from 'next/link';
import { Suspense } from 'react';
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
import { formatDate, formatDateTime } from '@/lib/format';
import { PAGE_SIZE, pageRange, param, parsePage, pickOption, type SearchParams } from '@/lib/params';
import { createClient } from '@/lib/supabase/server';

const STATUSES = ['active', 'suspended', 'deleted'] as const;

export default function UsersPage({ searchParams }: PageProps<'/users'>) {
  return (
    <>
      <PageHeader title="Users" description="Search by username, name, email or user id." />
      <Suspense fallback={<Loading />}>
        <UsersContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function UsersContent({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireAdmin();
  const sp = await searchParams;
  const q = param(sp, 'q');
  const status = pickOption(param(sp, 'status'), STATUSES);
  const page = parsePage(param(sp, 'page'));

  const supabase = await createClient();
  const { data, error } = await supabase.rpc('admin_list_users', {
    _query: q,
    _status: status,
    _limit: PAGE_SIZE,
    _offset: pageRange(page).from,
  });
  throwIfError(error, 'users');
  const rows = data ?? [];
  const total = Number(rows[0]?.total_count ?? 0);

  return (
    <>
      <FilterBar>
        <FilterSearch label="Search" value={q} placeholder="@username, name or email" />
        <FilterSelect
          name="status"
          label="Status"
          value={status}
          options={[
            { value: '', label: 'Any status' },
            ...STATUSES.map((s) => ({ value: s, label: s[0].toUpperCase() + s.slice(1) })),
          ]}
        />
        <FilterSubmit />
      </FilterBar>
      {rows.length === 0 ? (
        <EmptyState>No users match these filters.</EmptyState>
      ) : (
        <Table head={['User', 'Email', 'Status', 'Listings', 'Rating', 'Open reports', 'Joined', 'Last sign-in']}>
          {rows.map((u) => (
            <tr key={u.id} className="hover:bg-background">
              <td className="px-3 py-2">
                <Link href={`/users/${u.id}`} className="font-medium text-primary underline">
                  {u.username ? `@${u.username}` : '(no username yet)'}
                </Link>
                <div className="text-xs text-muted">
                  {u.display_name}
                  {u.is_admin ? ' · admin' : ''}
                </div>
              </td>
              <td className="px-3 py-2">{u.email}</td>
              <td className="px-3 py-2">
                <Badge value={u.status} />
              </td>
              <td className="px-3 py-2 tabular-nums">{u.listings_count}</td>
              <td className="px-3 py-2 tabular-nums">
                {u.rating_count > 0 ? `${Number(u.rating_avg).toFixed(1)} (${u.rating_count})` : 'No reviews'}
              </td>
              <td className={`px-3 py-2 tabular-nums ${u.open_reports > 0 ? 'font-semibold text-danger' : ''}`}>
                {u.open_reports}
              </td>
              <td className="px-3 py-2">{formatDate(u.created_at)}</td>
              <td className="px-3 py-2">{formatDateTime(u.last_sign_in_at)}</td>
            </tr>
          ))}
        </Table>
      )}
      <Pagination path="/users" params={{ q, status }} page={page} total={total} />
    </>
  );
}
