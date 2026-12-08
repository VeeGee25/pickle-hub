import type { ForgotPasswordInput, ResetPasswordInput, SignInInput, SignUpInput } from '@picklehub/shared';
import { unregisterPushForThisDevice } from '@/lib/push';
import { supabase } from '@/lib/supabase';
import { signOutOfGoogle } from './google';

export async function signIn({ email, password }: SignInInput) {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
}

export async function signUp({ email, password }: SignUpInput) {
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) throw error;
  // With email confirmation enabled no session is returned until the code is verified.
  return { needsVerification: !data.session };
}

export async function verifySignUpCode(email: string, token: string) {
  const { error } = await supabase.auth.verifyOtp({ email, token, type: 'email' });
  if (error) throw error;
}

export async function resendSignUpCode(email: string) {
  const { error } = await supabase.auth.resend({ email, type: 'signup' });
  if (error) throw error;
}

export async function requestPasswordReset({ email }: ForgotPasswordInput) {
  const { error } = await supabase.auth.resetPasswordForEmail(email);
  if (error) throw error;
}

/** Verifies the emailed recovery code (which signs the user in) and sets the new password. */
export async function resetPasswordWithCode(email: string, token: string, { password }: ResetPasswordInput) {
  const { error: verifyError } = await supabase.auth.verifyOtp({ email, token, type: 'recovery' });
  if (verifyError) throw verifyError;
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw error;
}

export async function signOut() {
  // Stop push alerts for this account on this phone; never block signing out.
  await unregisterPushForThisDevice().catch(() => undefined);
  await signOutOfGoogle();
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}
