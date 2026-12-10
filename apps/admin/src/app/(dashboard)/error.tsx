'use client';

export default function DashboardError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div role="alert" className="max-w-xl rounded-lg border border-danger/30 bg-danger/5 p-6">
      <h1 className="text-lg font-semibold text-danger">This page couldn&apos;t load</h1>
      <p className="mt-2 text-sm">{error.message}</p>
      {error.digest ? <p className="mt-1 text-xs text-muted">Reference: {error.digest}</p> : null}
      <button
        type="button"
        onClick={reset}
        className="mt-4 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-white"
      >
        Try again
      </button>
    </div>
  );
}
