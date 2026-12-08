// Deletes the caller's account. Called by the app with the user's session.
//   1. Verifies the session (the gateway also checks the JWT) and re-authenticates: the
//      password for email accounts; a sign-in within the last 10 minutes for accounts
//      without a password (Google), which the app gets by confirming with Google again.
//   2. public.delete_account_data(): refuses while deals are open, then removes
//      personal data and anonymises the profile ("Deleted user").
//   3. Deletes the avatar and listing photos from Storage.
//   4. Soft-deletes the auth user: Supabase scrambles the email, removes the password
//      and identities, and ends all sessions. The row stays, so chats, reviews and
//      completed deals the other party relies on remain intact.
// SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY come from the Edge runtime.
import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

const options = { auth: { persistSession: false, autoRefreshToken: false } };
const RECENT_SIGN_IN_MS = 10 * 60_000;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const jwt = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '') ?? '';
  if (!jwt) return json({ error: 'Please sign in again.' }, 401);

  let password: unknown;
  try {
    ({ password } = await req.json());
  } catch {
    return json({ error: 'Invalid request.' }, 400);
  }
  if (password !== undefined && password !== null && (typeof password !== 'string' || password.length > 200)) {
    return json({ error: 'Invalid request.' }, 400);
  }

  const url = Deno.env.get('SUPABASE_URL')!;
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, options);

  const { data: userData, error: userError } = await admin.auth.getUser(jwt);
  const user = userData?.user;
  if (userError || !user) return json({ error: 'Please sign in again.' }, 401);

  // Re-authenticate, so a stolen session alone can't delete the account.
  const hasPassword = (user.identities ?? []).some((i) => i.provider === 'email');
  if (hasPassword) {
    if (typeof password !== 'string' || password.length === 0 || !user.email) {
      return json({ error: 'Enter your password.' }, 400);
    }
    // Check the password with a throwaway client.
    const check = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, options);
    const { error: passwordError } = await check.auth.signInWithPassword({ email: user.email, password });
    if (passwordError) {
      const tooMany = passwordError.code === 'over_request_rate_limit';
      return json({ error: tooMany ? 'Too many attempts. Please wait a minute.' : 'Incorrect password.' }, tooMany ? 429 : 403);
    }
    await check.auth.signOut({ scope: 'local' }).catch(() => undefined);
  } else {
    // Accounts without a password (Google sign-in): the app re-confirms with Google first,
    // which refreshes last_sign_in_at. Require that to be recent.
    const lastSignIn = user.last_sign_in_at ? Date.parse(user.last_sign_in_at) : 0;
    if (Date.now() - lastSignIn > RECENT_SIGN_IN_MS) {
      return json({ error: 'For your security, confirm with Google again, then delete.', reauth: true }, 401);
    }
  }

  const { data: cleanup, error: dataError } = await admin.rpc('delete_account_data', { _user_id: user.id });
  if (dataError) {
    // P0001 messages are written for users (for example, open deals block deletion).
    if (dataError.code === 'P0001') return json({ error: dataError.message }, 409);
    console.error('delete_account_data failed', dataError.code);
    return json({ error: 'Could not delete your account. Please try again.' }, 500);
  }

  const { avatar_path: avatarPath, listing_image_paths: listingPaths } = (cleanup ?? {}) as {
    avatar_path?: string | null;
    listing_image_paths?: string[];
  };
  if (avatarPath) {
    const { error } = await admin.storage.from('avatars').remove([avatarPath]);
    if (error) console.error('avatar cleanup failed');
  }
  const paths = listingPaths ?? [];
  for (let i = 0; i < paths.length; i += 100) {
    const { error } = await admin.storage.from('listing-images').remove(paths.slice(i, i + 100));
    if (error) console.error('listing photo cleanup failed');
  }

  const { error: authError } = await admin.auth.admin.deleteUser(user.id, true);
  if (authError) {
    console.error('auth soft delete failed', authError.code);
    return json({ error: 'Your data was removed, but signing you out everywhere failed. Please try again.' }, 500);
  }

  return json({ deleted: true });
});
