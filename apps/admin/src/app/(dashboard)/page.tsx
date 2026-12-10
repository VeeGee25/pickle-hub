import { Suspense } from 'react';
import { DailyColumns, LabeledBars } from '@/components/charts';
import { Card, Loading, PageHeader, StatCard } from '@/components/ui';
import { requireAdmin } from '@/lib/auth';
import { throwIfError } from '@/lib/errors';
import { formatPHP } from '@picklehub/shared';
import { createClient } from '@/lib/supabase/server';

type Overview = {
  users_total: number;
  users_new_7d: number;
  users_suspended: number;
  listings_active: number;
  listings_featured: number;
  listings_new_7d: number;
  reports_open: number;
  disputes_open: number;
  deals_open: number;
  deals_completed: number;
  deals_completed_30d: number;
  completed_value_php: number;
  signups_by_day: { day: string; count: number }[];
  top_categories: { name: string; count: number }[];
};

export default function OverviewPage() {
  return (
    <>
      <PageHeader title="Overview" description="Live numbers from the database. Nothing here is estimated." />
      <Suspense fallback={<Loading />}>
        <OverviewContent />
      </Suspense>
    </>
  );
}

async function OverviewContent() {
  await requireAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('admin_overview');
  throwIfError(error, 'the overview');
  const o = data as unknown as Overview;

  return (
    <div className="flex flex-col gap-6">
      <section aria-label="Needs attention" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Open reports" value={o.reports_open} hint="Open or being reviewed" href="/reports" />
        <StatCard label="Open disputes" value={o.disputes_open} hint="Deals on hold" href="/deals?status=disputed" />
        <StatCard label="Suspended accounts" value={o.users_suspended} href="/users?status=suspended" />
        <StatCard
          label="Open deals"
          value={o.deals_open}
          hint="Reserved or arranging handover"
          href="/deals?status=open"
        />
      </section>

      <section aria-label="Marketplace" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Users" value={o.users_total} hint={`${o.users_new_7d} new in the last 7 days`} href="/users" />
        <StatCard
          label="Active listings"
          value={o.listings_active}
          hint={`${o.listings_new_7d} published in the last 7 days`}
          href="/listings?status=active"
        />
        <StatCard label="Featured listings" value={o.listings_featured} href="/listings?featured=yes" />
        <StatCard
          label="Completed deals"
          value={o.deals_completed}
          hint={`${o.deals_completed_30d} in the last 30 days · ${formatPHP(Number(o.completed_value_php))} agreed in total`}
          href="/deals?status=completed"
        />
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <DailyColumns title="Sign-ups per day, last 30 days" data={o.signups_by_day} />
        </Card>
        <Card>
          <LabeledBars title="Active listings by category (top 8)" data={o.top_categories} />
        </Card>
      </div>
    </div>
  );
}
