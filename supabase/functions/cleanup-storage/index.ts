// Removes orphaned files from Storage: photos and avatars nothing points at any more
// (see public.orphaned_storage_files). Called once a day by the `cleanup-orphaned-storage`
// pg_cron job through pg_net, never by apps.
// Auth: shared secret in the `x-cleanup-secret` header (CLEANUP_FUNCTION_SECRET).
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by the Edge runtime.
import { createClient } from 'npm:@supabase/supabase-js@2';

const BUCKETS = ['listing-images', 'avatars', 'message-images'] as const;
const BATCH = 100;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

/** Constant-time comparison so the secret can't be guessed byte by byte. */
function safeEqual(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  if (x.length !== y.length) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i]! ^ y[i]!;
  return diff === 0;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const secret = Deno.env.get('CLEANUP_FUNCTION_SECRET');
  const provided = req.headers.get('x-cleanup-secret') ?? '';
  if (!secret || !safeEqual(provided, secret)) return json({ error: 'Unauthorized' }, 401);

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const removed: Record<string, number> = {};
  const failed: Record<string, string> = {};
  for (const bucket of BUCKETS) {
    removed[bucket] = 0;
    const { data, error } = await admin.rpc('orphaned_storage_files', { _bucket: bucket });
    if (error) {
      failed[bucket] = 'lookup failed';
      continue;
    }
    const paths = (data ?? []) as string[];
    for (let i = 0; i < paths.length; i += BATCH) {
      const chunk = paths.slice(i, i + BATCH);
      const { error: removeError } = await admin.storage.from(bucket).remove(chunk);
      if (removeError) {
        failed[bucket] = 'remove failed';
        break;
      }
      removed[bucket] += chunk.length;
    }
  }

  console.log(JSON.stringify({ removed, failed }));
  return json({ removed, failed }, Object.keys(failed).length ? 500 : 200);
});
