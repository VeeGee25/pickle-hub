import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { REPORT_REASON_LABELS, type ReportReason } from '@picklehub/shared';
import { ActionForm } from '@/components/ActionForm';
import { Badge, Card, EmptyState, Loading, PageHeader } from '@/components/ui';
import { requireAdmin } from '@/lib/auth';
import { throwIfError } from '@/lib/errors';
import { formatDateTime, userLabel } from '@/lib/format';
import { createClient, type AdminSupabase } from '@/lib/supabase/server';
import { removeListing, restoreListing, setReviewStatus, updateReport } from '../../actions';
import { reportTargetType } from '../target';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function ReportPage({ params }: PageProps<'/reports/[id]'>) {
  return (
    <Suspense fallback={<Loading />}>
      <ReportContent params={params} />
    </Suspense>
  );
}

async function ReportContent({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const supabase = await createClient();
  const { data: report, error } = await supabase
    .from('reports')
    .select(
      'id, reason, details, status, created_at, resolution_note, resolved_at, listing_id, reported_user_id, conversation_id, review_id, reporter_id, ' +
        'reporter:profiles!reports_reporter_id_fkey(username, display_name), resolver:profiles!reports_resolved_by_fkey(username, display_name)',
    )
    .eq('id', id)
    .maybeSingle();
  throwIfError(error, 'the report');
  if (!report) notFound();
  const r = report as unknown as ReportDetail;
  const target = reportTargetType(r);

  // Other reports about the same thing, to see whether it's a pattern.
  const { count: sameTarget, error: countError } = await supabase
    .from('reports')
    .select('id', { count: 'exact', head: true })
    .eq(target.type === 'user' ? 'reported_user_id' : `${target.type}_id`, target.id)
    .neq('id', r.id);
  throwIfError(countError, 'related reports');

  const open = r.status === 'open' || r.status === 'reviewing';

  return (
    <>
      <PageHeader
        title={`${REPORT_REASON_LABELS[r.reason as ReportReason]} · ${target.label}`}
        description={`Filed ${formatDateTime(r.created_at)} by ${userLabel(r.reporter)}`}
      >
        <Link href="/reports" className="text-sm text-primary underline">
          ← Report queue
        </Link>
      </PageHeader>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="flex flex-col gap-4 lg:col-span-2">
          <Card>
            <h2 className="mb-2 text-sm font-semibold">What the reporter said</h2>
            <p className="whitespace-pre-wrap text-sm">{r.details ?? 'No details given.'}</p>
            <p className="mt-3 text-xs text-muted">
              Reporter:{' '}
              <Link href={`/users/${r.reporter_id}`} className="underline">
                {userLabel(r.reporter)}
              </Link>
              {' · '}
              {sameTarget
                ? `${sameTarget} other report(s) about the same ${target.label.toLowerCase()}`
                : 'No other reports about this'}
            </p>
          </Card>

          <Card>
            <h2 className="mb-3 text-sm font-semibold">Reported {target.label.toLowerCase()}</h2>
            {target.type === 'listing' ? <ListingTarget supabase={supabase} id={target.id} /> : null}
            {target.type === 'user' ? <UserTarget supabase={supabase} id={target.id} /> : null}
            {target.type === 'review' ? <ReviewTarget supabase={supabase} id={target.id} /> : null}
            {target.type === 'conversation' ? <ConversationTarget supabase={supabase} reportId={r.id} /> : null}
          </Card>
        </div>

        <Card>
          <h2 className="mb-2 text-sm font-semibold">Report status</h2>
          <Badge value={r.status} />
          {r.resolution_note ? (
            <p className="mt-2 text-sm">
              <span className="text-muted">
                Note by {userLabel(r.resolver)} on {formatDateTime(r.resolved_at)}:
              </span>{' '}
              {r.resolution_note}
            </p>
          ) : null}
          <div className="mt-4 flex flex-col gap-3">
            {r.status === 'open' ? (
              <ActionForm
                action={updateReport}
                fields={{ id: r.id, status: 'reviewing', reason: '' }}
                label="Start reviewing"
                confirmLabel="Mark as reviewing"
              />
            ) : null}
            {open ? (
              <>
                <ActionForm
                  action={updateReport}
                  fields={{ id: r.id, status: 'resolved' }}
                  label="Resolve"
                  tone="primary"
                  reasonLabel="What was done (internal note)"
                  description="Take any action on the reported item first. The reporter gets a generic “we reviewed your report” notice."
                />
                <ActionForm
                  action={updateReport}
                  fields={{ id: r.id, status: 'dismissed' }}
                  label="Dismiss"
                  reasonLabel="Why no action is needed (internal note)"
                />
              </>
            ) : (
              <ActionForm
                action={updateReport}
                fields={{ id: r.id, status: 'open', reason: '' }}
                label="Reopen"
                confirmLabel="Reopen report"
              />
            )}
          </div>
        </Card>
      </div>
    </>
  );
}

async function ListingTarget({ supabase, id }: { supabase: AdminSupabase; id: string }) {
  const { data: l, error } = await supabase
    .from('listings')
    .select(
      'id, title, status, description, removed_reason, seller_id, seller:profiles!listings_seller_id_fkey(username, display_name, status)',
    )
    .eq('id', id)
    .maybeSingle();
  throwIfError(error, 'the listing');
  if (!l) return <EmptyState>The listing no longer exists.</EmptyState>;

  return (
    <div className="flex flex-col gap-3 text-sm">
      <div className="flex items-center gap-2">
        <Link href={`/listings?q=${l.id}`} className="font-medium text-primary underline">
          {l.title}
        </Link>
        <Badge value={l.status} />
      </div>
      <p className="line-clamp-6 whitespace-pre-wrap text-muted">{l.description || 'No description.'}</p>
      <p>
        Seller:{' '}
        <Link href={`/users/${l.seller_id}`} className="text-primary underline">
          {userLabel(l.seller)}
        </Link>{' '}
        {l.seller && l.seller.status !== 'active' ? <Badge value={l.seller.status} /> : null}
      </p>
      {l.status === 'removed' ? (
        <ActionForm
          action={restoreListing}
          fields={{ id: l.id }}
          label="Restore listing"
          tone="primary"
          reasonLabel="Note for the audit log"
        />
      ) : l.status !== 'draft' ? (
        <ActionForm
          action={removeListing}
          fields={{ id: l.id }}
          label="Remove listing"
          tone="danger"
          reasonLabel="Reason (shown to the seller)"
          description="Hidden from everyone but the seller; pending offers are cancelled."
        />
      ) : null}
      <p className="text-xs text-muted">To suspend the seller, open their profile.</p>
    </div>
  );
}

async function UserTarget({ supabase, id }: { supabase: AdminSupabase; id: string }) {
  const { data: p, error } = await supabase
    .from('profiles')
    .select('id, username, display_name, status, bio')
    .eq('id', id)
    .maybeSingle();
  throwIfError(error, 'the user');
  if (!p) return <EmptyState>The account no longer exists.</EmptyState>;
  return (
    <div className="flex flex-col gap-2 text-sm">
      <p>
        <Link href={`/users/${p.id}`} className="font-medium text-primary underline">
          {userLabel(p)}
        </Link>{' '}
        <Badge value={p.status} />
      </p>
      {p.bio ? <p className="whitespace-pre-wrap text-muted">{p.bio}</p> : null}
      <p className="text-xs text-muted">
        Open the profile to see their listings, reviews and other reports, or to suspend them.
      </p>
    </div>
  );
}

async function ReviewTarget({ supabase, id }: { supabase: AdminSupabase; id: string }) {
  const { data, error } = await supabase
    .from('reviews')
    .select(
      'id, rating, comment, status, hidden_reason, listing_title, created_at, reviewer_id, reviewee_id, ' +
        'reviewer:profiles!reviews_reviewer_id_fkey(username, display_name), reviewee:profiles!reviews_reviewee_id_fkey(username, display_name)',
    )
    .eq('id', id)
    .maybeSingle();
  throwIfError(error, 'the review');
  if (!data) return <EmptyState>The review no longer exists.</EmptyState>;
  const rv = data as unknown as ReviewDetail;
  return (
    <div className="flex flex-col gap-2 text-sm">
      <p>
        <span className="font-semibold">{rv.rating} ★</span> on “{rv.listing_title}” <Badge value={rv.status} />
      </p>
      <p className="whitespace-pre-wrap">{rv.comment ?? 'No comment.'}</p>
      <p className="text-xs text-muted">
        By{' '}
        <Link href={`/users/${rv.reviewer_id}`} className="underline">
          {userLabel(rv.reviewer)}
        </Link>{' '}
        about{' '}
        <Link href={`/users/${rv.reviewee_id}`} className="underline">
          {userLabel(rv.reviewee)}
        </Link>{' '}
        · {formatDateTime(rv.created_at)}
      </p>
      {rv.status === 'published' ? (
        <ActionForm
          action={setReviewStatus}
          fields={{ id: rv.id, status: 'hidden' }}
          label="Hide review"
          tone="danger"
          reasonLabel="Reason (sent to the reviewer)"
          description="Hidden reviews stop counting towards the rating."
        />
      ) : (
        <ActionForm
          action={setReviewStatus}
          fields={{ id: rv.id, status: 'published' }}
          label="Republish review"
          tone="primary"
          reasonLabel="Note for the audit log"
        />
      )}
    </div>
  );
}

async function ConversationTarget({ supabase, reportId }: { supabase: AdminSupabase; reportId: string }) {
  const { data, error } = await supabase.rpc('admin_reported_conversation', { _report_id: reportId });
  throwIfError(error, 'the chat');
  const messages = data ?? [];
  const people = new Map(messages.filter((m) => m.sender_id).map((m) => [m.sender_id, m.sender_name]));

  return (
    <div className="flex flex-col gap-3 text-sm">
      <p className="text-xs text-muted">
        Private chat, shown only because it was reported. Opening it is recorded in the audit log. Photos aren&apos;t
        shown.
      </p>
      <p>
        People:{' '}
        {[...people].map(([senderId, name], i) => (
          <span key={senderId}>
            {i > 0 ? ', ' : ''}
            <Link href={`/users/${senderId}`} className="text-primary underline">
              {name}
            </Link>
          </span>
        ))}
      </p>
      {messages.length === 0 ? (
        <EmptyState>No messages.</EmptyState>
      ) : (
        <ol className="flex max-h-[32rem] flex-col gap-2 overflow-y-auto rounded-md bg-background p-3">
          {messages.map((m) => (
            <li key={m.id} className={m.kind === 'system' ? 'text-center text-xs text-muted' : ''}>
              {m.kind === 'system' ? (
                m.body
              ) : (
                <>
                  <span className="text-xs text-muted">
                    {m.sender_name} · {formatDateTime(m.created_at)}
                  </span>
                  <p className="whitespace-pre-wrap">
                    {m.body}
                    {m.has_image ? <em className="text-muted"> [photo]</em> : null}
                  </p>
                </>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

type Who = { username: string | null; display_name: string | null } | null;

type ReportDetail = {
  id: string;
  reason: string;
  details: string | null;
  status: string;
  created_at: string;
  resolution_note: string | null;
  resolved_at: string | null;
  listing_id: string | null;
  reported_user_id: string | null;
  conversation_id: string | null;
  review_id: string | null;
  reporter_id: string;
  reporter: Who;
  resolver: Who;
};

type ReviewDetail = {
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
