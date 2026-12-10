import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { REPORT_REASON_LABELS, LISTING_STATUS_LABELS, type ListingStatus, type ReportReason } from '@picklehub/shared';
import { ActionForm } from '@/components/ActionForm';
import { Badge, Card, EmptyState, Loading, PageHeader, Table } from '@/components/ui';
import { requireAdmin } from '@/lib/auth';
import { throwIfError } from '@/lib/errors';
import { formatDate, formatDateTime, userLabel } from '@/lib/format';
import { createClient } from '@/lib/supabase/server';
import { setUserStatus } from '../../actions';

type Detail = {
  id: string;
  username: string | null;
  display_name: string | null;
  bio: string | null;
  status: 'active' | 'suspended' | 'deleted';
  rating_avg: number;
  rating_count: number;
  location: string | null;
  created_at: string;
  email: string | null;
  email_confirmed_at: string | null;
  last_sign_in_at: string | null;
  providers: string[];
  is_admin: boolean;
  listings_by_status: Partial<Record<ListingStatus, number>>;
  deals_completed: number;
  deals_open: number;
  reports_against: number;
  reports_filed: number;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function UserPage({ params }: PageProps<'/users/[id]'>) {
  return (
    <Suspense fallback={<Loading />}>
      <UserContent params={params} />
    </Suspense>
  );
}

async function UserContent({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const supabase = await createClient();
  const { data, error } = await supabase.rpc('admin_user_detail', { _user_id: id });
  if (error?.code === 'P0001') notFound();
  throwIfError(error, 'the user');
  const u = data as unknown as Detail;

  const reportColumns = 'id, reason, status, created_at, listing_id';
  const [listings, userReports, listingReports, reviews] = await Promise.all([
    supabase
      .from('listings')
      .select('id, title, status, price_php, is_featured, created_at')
      .eq('seller_id', id)
      .order('created_at', { ascending: false })
      .limit(20),
    supabase
      .from('reports')
      .select(reportColumns)
      .eq('reported_user_id', id)
      .order('created_at', { ascending: false })
      .limit(20),
    supabase
      .from('reports')
      .select(`${reportColumns}, listing:listings!inner(seller_id)`)
      .eq('listing.seller_id', id)
      .order('created_at', { ascending: false })
      .limit(20),
    supabase
      .from('reviews')
      .select(
        'id, rating, comment, status, created_at, listing_title, reviewer:profiles!reviews_reviewer_id_fkey(username, display_name)',
      )
      .eq('reviewee_id', id)
      .order('created_at', { ascending: false })
      .limit(20),
  ]);
  throwIfError(listings.error, 'listings');
  throwIfError(userReports.error, 'reports');
  throwIfError(listingReports.error, 'reports');
  throwIfError(reviews.error, 'reviews');
  const listingRows = listings.data ?? [];
  const reviewRows = reviews.data ?? [];
  const reports = [...(userReports.data ?? []), ...(listingReports.data ?? [])]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 20);

  const canChangeStatus = u.status !== 'deleted' && !u.is_admin;

  return (
    <>
      <PageHeader
        title={u.username ? `@${u.username}` : (u.display_name ?? 'User')}
        description={u.display_name ?? undefined}
      >
        <Link href="/users" className="text-sm text-primary underline">
          ← All users
        </Link>
      </PageHeader>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
            <Item label="Status">
              <Badge value={u.status} />
              {u.is_admin ? <span className="ml-2 text-xs text-muted">Admin</span> : null}
            </Item>
            <Item label="Email">
              {u.email ?? '—'}{' '}
              {u.email_confirmed_at ? '' : <span className="text-xs text-danger">(not confirmed)</span>}
            </Item>
            <Item label="Sign-in methods">{u.providers.length ? u.providers.join(', ') : '—'}</Item>
            <Item label="Last sign-in">{formatDateTime(u.last_sign_in_at)}</Item>
            <Item label="Joined">{formatDate(u.created_at)}</Item>
            <Item label="Location">{u.location ?? '—'}</Item>
            <Item label="Rating">
              {u.rating_count > 0
                ? `${Number(u.rating_avg).toFixed(2)} from ${u.rating_count} review(s)`
                : 'No reviews yet'}
            </Item>
            <Item label="Deals">
              {u.deals_completed} completed · {u.deals_open} open
            </Item>
            <Item label="Reports">
              {u.reports_against} against this user · {u.reports_filed} filed by them
            </Item>
            <Item label="Listings">
              {Object.entries(u.listings_by_status).length === 0
                ? 'None'
                : Object.entries(u.listings_by_status)
                    .map(([s, n]) => `${n} ${LISTING_STATUS_LABELS[s as ListingStatus].toLowerCase()}`)
                    .join(' · ')}
            </Item>
            {u.bio ? (
              <div className="col-span-2">
                <dt className="text-xs text-muted">Bio</dt>
                <dd className="whitespace-pre-wrap">{u.bio}</dd>
              </div>
            ) : null}
          </dl>
        </Card>

        <Card>
          <h2 className="mb-2 text-sm font-semibold">Account actions</h2>
          {canChangeStatus ? (
            u.status === 'active' ? (
              <ActionForm
                action={setUserStatus}
                fields={{ id: u.id, status: 'suspended' }}
                label="Suspend account"
                tone="danger"
                reasonLabel="Reason (sent to the user)"
                description={
                  <>
                    They can still sign in, but can&apos;t sell, chat or make offers, and their listings are hidden.
                    Pending offers are cancelled.
                    {u.deals_open > 0 ? (
                      <strong className="block text-danger">
                        They have {u.deals_open} open deal(s). Close them from Deals &amp; disputes if needed.
                      </strong>
                    ) : null}
                  </>
                }
              />
            ) : (
              <ActionForm
                action={setUserStatus}
                fields={{ id: u.id, status: 'active' }}
                label="Restore account"
                tone="primary"
                reasonLabel="Note for the audit log"
              />
            )
          ) : (
            <p className="text-sm text-muted">
              {u.status === 'deleted'
                ? 'This account was deleted by its owner.'
                : 'Admin accounts can’t be suspended here.'}
            </p>
          )}
        </Card>
      </div>

      <h2 className="mb-2 mt-8 text-lg font-semibold">Listings</h2>
      {listingRows.length === 0 ? (
        <EmptyState>No listings.</EmptyState>
      ) : (
        <Table head={['Title', 'Status', 'Created']}>
          {listingRows.map((l) => (
            <tr key={l.id}>
              <td className="px-3 py-2">
                <Link href={`/listings?q=${l.id}`} className="text-primary underline">
                  {l.title}
                </Link>
                {l.is_featured ? <span className="ml-2 text-xs text-muted">Featured</span> : null}
              </td>
              <td className="px-3 py-2">
                <Badge value={l.status} />
              </td>
              <td className="px-3 py-2">{formatDate(l.created_at)}</td>
            </tr>
          ))}
        </Table>
      )}

      <h2 className="mb-2 mt-8 text-lg font-semibold">Reports about this user or their listings</h2>
      {reports.length === 0 ? (
        <EmptyState>No reports.</EmptyState>
      ) : (
        <Table head={['Reason', 'About', 'Status', 'Filed']}>
          {reports.map((r) => (
            <tr key={r.id}>
              <td className="px-3 py-2">
                <Link href={`/reports/${r.id}`} className="text-primary underline">
                  {REPORT_REASON_LABELS[r.reason as ReportReason]}
                </Link>
              </td>
              <td className="px-3 py-2">{r.listing_id ? 'A listing' : 'The user'}</td>
              <td className="px-3 py-2">
                <Badge value={r.status} />
              </td>
              <td className="px-3 py-2">{formatDate(r.created_at)}</td>
            </tr>
          ))}
        </Table>
      )}

      <h2 className="mb-2 mt-8 text-lg font-semibold">Reviews received</h2>
      {reviewRows.length === 0 ? (
        <EmptyState>No reviews.</EmptyState>
      ) : (
        <Table head={['Rating', 'Comment', 'From', 'Status', 'Date']}>
          {reviewRows.map((r) => (
            <tr key={r.id}>
              <td className="px-3 py-2 tabular-nums">{r.rating} ★</td>
              <td className="max-w-md px-3 py-2">
                <span className="text-xs text-muted">{r.listing_title}</span>
                <p className="whitespace-pre-wrap">{r.comment ?? '—'}</p>
              </td>
              <td className="px-3 py-2">{userLabel(r.reviewer)}</td>
              <td className="px-3 py-2">
                <Badge value={r.status} />
              </td>
              <td className="px-3 py-2">{formatDate(r.created_at)}</td>
            </tr>
          ))}
        </Table>
      )}
      <p className="mt-2 text-xs text-muted">
        Hide or republish reviews from{' '}
        <Link href="/reviews" className="underline">
          Reviews
        </Link>
        .
      </p>
    </>
  );
}

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}
