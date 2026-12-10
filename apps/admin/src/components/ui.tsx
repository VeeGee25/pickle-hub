import Link from 'next/link';
import type { ReactNode } from 'react';
import { formatCount, humanize } from '@/lib/format';
import { hrefWith, PAGE_SIZE } from '@/lib/params';

export function PageHeader({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold text-primary">{title}</h1>
        {description ? <p className="mt-1 text-sm text-muted">{description}</p> : null}
      </div>
      {children}
    </header>
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-lg border border-border bg-surface p-4 ${className}`}>{children}</section>;
}

export function StatCard({ label, value, hint, href }: { label: string; value: number; hint?: string; href?: string }) {
  const body = (
    <>
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums text-foreground">{formatCount(value)}</p>
      {hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
    </>
  );
  return href ? (
    <Link href={href} className="rounded-lg border border-border bg-surface p-4 transition-colors hover:border-primary">
      {body}
    </Link>
  ) : (
    <div className="rounded-lg border border-border bg-surface p-4">{body}</div>
  );
}

const badgeTone: Record<string, string> = {
  // accounts
  active: 'bg-accent/60 text-primary',
  suspended: 'bg-danger/10 text-danger',
  deleted: 'bg-border text-muted',
  // listings
  draft: 'bg-border text-muted',
  reserved: 'bg-amber-100 text-amber-900',
  sold: 'bg-primary/10 text-primary',
  archived: 'bg-border text-muted',
  removed: 'bg-danger/10 text-danger',
  // deals
  arrangement_pending: 'bg-amber-100 text-amber-900',
  completed: 'bg-primary/10 text-primary',
  cancelled: 'bg-border text-muted',
  disputed: 'bg-danger/10 text-danger',
  // reports
  open: 'bg-danger/10 text-danger',
  reviewing: 'bg-amber-100 text-amber-900',
  resolved: 'bg-primary/10 text-primary',
  dismissed: 'bg-border text-muted',
  // reviews
  published: 'bg-accent/60 text-primary',
  hidden: 'bg-danger/10 text-danger',
  featured: 'bg-accent text-primary',
};

export function Badge({ value, label }: { value: string; label?: string }) {
  return (
    <span
      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ${badgeTone[value] ?? 'bg-border text-foreground'}`}
    >
      {label ?? humanize(value)}
    </span>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <p className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted">{children}</p>;
}

export function Table({ head, children }: { head: string[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-surface">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-border bg-background text-xs uppercase tracking-wide text-muted">
          <tr>
            {head.map((h) => (
              <th key={h} scope="col" className="px-3 py-2 font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">{children}</tbody>
      </table>
    </div>
  );
}

export function Pagination({
  path,
  params,
  page,
  total,
}: {
  path: string;
  params: Record<string, string | undefined>;
  page: number;
  total: number;
}) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (pages <= 1) return <p className="mt-3 text-sm text-muted">{formatCount(total)} total</p>;
  return (
    <nav aria-label="Pagination" className="mt-3 flex items-center gap-3 text-sm">
      <span className="text-muted">
        Page {page} of {pages} · {formatCount(total)} total
      </span>
      {page > 1 ? (
        <Link className="text-primary underline" href={hrefWith(path, { ...params, page: page - 1 })}>
          Previous
        </Link>
      ) : null}
      {page < pages ? (
        <Link className="text-primary underline" href={hrefWith(path, { ...params, page: page + 1 })}>
          Next
        </Link>
      ) : null}
    </nav>
  );
}

/** A GET form for list filters; works without JavaScript. */
export function FilterBar({ children }: { children: ReactNode }) {
  return <form className="mb-4 flex flex-wrap items-end gap-3">{children}</form>;
}

export function FilterSelect({
  name,
  label,
  value,
  options,
}: {
  name: string;
  label: string;
  value: string | undefined;
  options: { value: string; label: string }[];
}) {
  return (
    <label className="flex flex-col gap-1 text-xs font-medium text-muted">
      {label}
      <select
        name={name}
        defaultValue={value ?? ''}
        className="rounded-md border border-border bg-surface px-2 py-1.5 text-sm text-foreground"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function FilterSearch({
  name = 'q',
  label,
  value,
  placeholder,
}: {
  name?: string;
  label: string;
  value?: string;
  placeholder?: string;
}) {
  return (
    <label className="flex flex-col gap-1 text-xs font-medium text-muted">
      {label}
      <input
        type="search"
        name={name}
        defaultValue={value}
        placeholder={placeholder}
        className="w-64 rounded-md border border-border bg-surface px-2 py-1.5 text-sm text-foreground"
      />
    </label>
  );
}

export function FilterSubmit() {
  return (
    <button type="submit" className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-white">
      Apply
    </button>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-sm font-medium">
      {label}
      {children}
      {hint ? <span className="text-xs font-normal text-muted">{hint}</span> : null}
    </label>
  );
}

export const inputClass = 'rounded-md border border-border bg-surface px-2 py-1.5 text-sm font-normal';

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <p role="status" className="p-6 text-sm text-muted">
      {label}
    </p>
  );
}
