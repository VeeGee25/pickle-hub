// Public settings shared with the mobile app (same Supabase project). No secrets:
// the dashboard runs as the signed-in admin, so RLS and the admin_* checks apply.
export function supabaseEnv(): { url: string; anonKey: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error(
      'Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY. Copy apps/admin/.env.example to .env.local and fill them in.',
    );
  }
  return { url, anonKey };
}

/** Public URL of a file in the public listing-images bucket. */
export function listingImageUrl(path: string): string {
  const { url } = supabaseEnv();
  return `${url}/storage/v1/object/public/listing-images/${path.split('/').map(encodeURIComponent).join('/')}`;
}
