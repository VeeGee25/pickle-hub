import { formatCount, formatDate } from '@/lib/format';

/**
 * Single-series column chart of daily counts (one hue, no legend). Each column
 * has a hover/focus tooltip, and the same numbers are available as a table.
 */
export function DailyColumns({ title, data }: { title: string; data: { day: string; count: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.count));
  const total = data.reduce((sum, d) => sum + d.count, 0);
  return (
    <figure className="flex flex-col gap-3">
      <figcaption className="flex items-baseline justify-between">
        <span className="text-sm font-semibold">{title}</span>
        <span className="text-xs text-muted">{formatCount(total)} in total</span>
      </figcaption>
      <div
        className="flex h-40 items-end gap-0.5 border-b border-border"
        role="img"
        aria-label={`${title}: ${formatCount(total)} in total`}
      >
        {data.map((d) => (
          <div key={d.day} tabIndex={0} className="group relative flex h-full flex-1 items-end outline-none">
            <div
              className="w-full rounded-t bg-primary transition-opacity group-hover:opacity-80 group-focus:opacity-80"
              style={{ height: d.count === 0 ? 0 : `${Math.max(3, (d.count / max) * 100)}%` }}
            />
            <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded bg-foreground px-2 py-1 text-xs text-white group-hover:block group-focus:block">
              {formatDate(d.day)}: {formatCount(d.count)}
            </div>
          </div>
        ))}
      </div>
      <div className="flex justify-between text-xs text-muted">
        <span>{formatDate(data[0]?.day)}</span>
        <span>{formatDate(data[data.length - 1]?.day)}</span>
      </div>
      <details className="text-xs">
        <summary className="cursor-pointer text-muted">Show as table</summary>
        <table className="mt-2 w-full max-w-xs">
          <tbody>
            {data.map((d) => (
              <tr key={d.day} className="border-b border-border">
                <td className="py-0.5">{formatDate(d.day)}</td>
                <td className="py-0.5 text-right tabular-nums">{formatCount(d.count)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

/** Horizontal bars with the label and value written beside each bar. */
export function LabeledBars({ title, data }: { title: string; data: { name: string; count: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.count));
  return (
    <figure className="flex flex-col gap-3">
      <figcaption className="text-sm font-semibold">{title}</figcaption>
      <ul className="flex flex-col gap-2">
        {data.map((d) => (
          <li key={d.name} className="grid grid-cols-[8rem_1fr_3rem] items-center gap-2 text-sm">
            <span className="truncate">{d.name}</span>
            <span className="h-3 rounded-r bg-background">
              <span
                className="block h-full rounded-r bg-primary"
                style={{ width: d.count === 0 ? 0 : `${Math.max(2, (d.count / max) * 100)}%` }}
              />
            </span>
            <span className="text-right tabular-nums text-muted">{formatCount(d.count)}</span>
          </li>
        ))}
      </ul>
    </figure>
  );
}
