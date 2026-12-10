import { Suspense } from 'react';
import {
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
import { formatDateTime, userLabel } from '@/lib/format';
import { pageRange, param, parsePage, pickOption, type SearchParams } from '@/lib/params';
import { createClient } from '@/lib/supabase/server';

const TABLES = [
  'profiles',
  'listings',
  'reports',
  'reviews',
  'transactions',
  'categories',
  'category_attributes',
  'brands',
  'conversations',
] as const;

export default function AuditPage({ searchParams }: PageProps<'/audit'>) {
  return (
    <>
      <PageHeader
        title="Audit log"
        description="Every admin action and account deletion, newest first. Entries can't be edited or deleted."
      />
      <Suspense fallback={<Loading />}>
        <AuditContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function AuditContent({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireAdmin();
  const sp = await searchParams;
  const table = pickOption(param(sp, 'table'), TABLES);
  const target = param(sp, 'target');
  const page = parsePage(param(sp, 'page'));
  const { from, to } = pageRange(page);

  const supabase = await createClient();
  let query = supabase
    .from('audit_logs')
    .select('id, actor_id, action, target_table, target_id, before, after, reason, created_at', { count: 'exact' })
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .range(from, to);
  if (table) query = query.eq('target_table', table);
  if (target) query = query.eq('target_id', target);
  const { data, error, count } = await query;
  throwIfError(error, 'the audit log');
  const rows = data ?? [];

  // audit_logs.actor_id points at auth.users, so look the names up separately.
  const actorIds = [...new Set(rows.map((r) => r.actor_id).filter((v): v is string => Boolean(v)))];
  const { data: actors, error: actorError } = actorIds.length
    ? await supabase.from('profiles').select('id, username, display_name').in('id', actorIds)
    : { data: [], error: null };
  throwIfError(actorError, 'people in the audit log');
  const actorById = new Map((actors ?? []).map((a) => [a.id, a]));

  return (
    <>
      <FilterBar>
        <FilterSelect
          name="table"
          label="What changed"
          value={table}
          options={[
            { value: '', label: 'Everything' },
            ...TABLES.map((t) => ({ value: t, label: t.replace(/_/g, ' ') })),
          ]}
        />
        <FilterSearch name="target" label="Target id" value={target} placeholder="Exact id" />
        <FilterSubmit />
      </FilterBar>
      {rows.length === 0 ? (
        <EmptyState>No entries.</EmptyState>
      ) : (
        <Table head={['When', 'Who', 'Action', 'Target', 'Reason', 'Change']}>
          {rows.map((r) => (
            <tr key={r.id} className="align-top">
              <td className="whitespace-nowrap px-3 py-2">{formatDateTime(r.created_at)}</td>
              <td className="px-3 py-2">{r.actor_id ? userLabel(actorById.get(r.actor_id)) : 'System'}</td>
              <td className="px-3 py-2 font-mono text-xs">{r.action}</td>
              <td className="px-3 py-2 text-xs">
                <span className="text-muted">{r.target_table}</span>
                <br />
                <span className="font-mono">{r.target_id}</span>
              </td>
              <td className="max-w-xs px-3 py-2">{r.reason ?? '—'}</td>
              <td className="max-w-sm px-3 py-2">
                {r.before || r.after ? (
                  <details>
                    <summary className="cursor-pointer text-xs text-primary">Show</summary>
                    <pre className="mt-1 max-h-60 overflow-auto whitespace-pre-wrap text-xs">
                      {JSON.stringify({ before: r.before, after: r.after }, null, 2)}
                    </pre>
                  </details>
                ) : (
                  '—'
                )}
              </td>
            </tr>
          ))}
        </Table>
      )}
      <Pagination path="/audit" params={{ table, target }} page={page} total={count ?? 0} />
    </>
  );
}
