export const PAGE_SIZE = 25;

export type SearchParams = Record<string, string | string[] | undefined>;

/** First value of a search param, trimmed; undefined when empty. */
export function param(params: SearchParams, key: string): string | undefined {
  const raw = params[key];
  const value = (Array.isArray(raw) ? raw[0] : raw)?.trim();
  return value ? value : undefined;
}

/** A 1-based page number from the URL; anything invalid becomes 1. */
export function parsePage(value: string | undefined): number {
  const page = Number(value);
  return Number.isInteger(page) && page >= 1 && page <= 10_000 ? page : 1;
}

/** Inclusive row range for Supabase's .range(). */
export function pageRange(page: number, size = PAGE_SIZE): { from: number; to: number } {
  const from = (page - 1) * size;
  return { from, to: from + size - 1 };
}

/** The value when it is one of the allowed options, otherwise the fallback. */
export function pickOption<T extends string>(value: string | undefined, allowed: readonly T[], fallback: T): T;
export function pickOption<T extends string>(value: string | undefined, allowed: readonly T[]): T | undefined;
export function pickOption<T extends string>(value: string | undefined, allowed: readonly T[], fallback?: T) {
  return value !== undefined && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

/** Builds a URL with the given params, dropping empty ones. */
export function hrefWith(path: string, params: Record<string, string | number | undefined>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') query.set(key, String(value));
  }
  const qs = query.toString();
  return qs ? `${path}?${qs}` : path;
}

/** Escapes % and _ for a PostgREST ilike filter, and strips characters that break the filter syntax. */
export function ilikePattern(text: string): string {
  const cleaned = text.replace(/[,()*\\]/g, ' ').trim();
  return `%${cleaned.replace(/[%_]/g, (c) => `\\${c}`)}%`;
}
