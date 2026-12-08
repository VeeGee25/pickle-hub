import { FunctionsHttpError } from '@supabase/supabase-js';
import { unregisterPushForThisDevice } from '@/lib/push';
import { supabase } from '@/lib/supabase';
import { signOutOfGoogle } from '@/features/auth/google';

/** Thrown with a message that is safe to show (it comes from our own Edge Function). */
export class AccountDeletionError extends Error {}

/**
 * Deletes the signed-in user's account through the `delete-account` Edge Function, which
 * re-checks the password (or, for accounts without one, requires a fresh Google
 * confirmation). On success the local session is cleared.
 */
export async function deleteAccount(password: string | null): Promise<void> {
  const { error } = await supabase.functions.invoke('delete-account', { body: { password } });
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const body = (await error.context.json().catch(() => null)) as { error?: unknown } | null;
      if (typeof body?.error === 'string') throw new AccountDeletionError(body.error);
    }
    throw new AccountDeletionError('Could not reach Pickle Hub. Check your connection and try again.');
  }
  // The server deleted this user's push tokens and ended every session; clear the local copies.
  await unregisterPushForThisDevice().catch(() => undefined);
  await signOutOfGoogle();
  await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
}
