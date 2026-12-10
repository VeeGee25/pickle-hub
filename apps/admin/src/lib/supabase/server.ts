import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { connection } from 'next/server';
import type { Database } from '@picklehub/shared/database';
import { supabaseEnv } from './env';

export type AdminSupabase = Awaited<ReturnType<typeof createClient>>;

/** A Supabase client acting as the signed-in user. Create one per request. */
export async function createClient() {
  // Everything that uses Supabase is per-user, so it only runs for a real request, never
  // while Next.js prerenders. (The client reads the clock as it starts, which Cache
  // Components flags during prerendering.)
  await connection();
  const cookieStore = await cookies();
  const { url, anonKey } = supabaseEnv();

  return createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Server Components can't write cookies. The proxy refreshes the session
          // on every request, so a token refreshed here is written there instead.
        }
      },
    },
  });
}
