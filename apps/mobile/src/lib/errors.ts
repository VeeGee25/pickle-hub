import { isAuthError } from '@supabase/supabase-js';

/**
 * Maps Supabase/Postgres errors to short, user-safe messages.
 * Raw database messages are never shown, except our own RAISE EXCEPTION
 * messages (SQLSTATE P0001), which are written to be user-facing.
 */
export function toUserMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (!error) return fallback;

  if (isAuthError(error)) {
    switch (error.code) {
      case 'invalid_credentials':
        return 'Incorrect email or password.';
      case 'email_not_confirmed':
        return 'Please verify your email before signing in.';
      case 'user_already_exists':
      case 'email_exists':
        return 'An account with this email already exists.';
      case 'weak_password':
        return 'Choose a stronger password (letters and numbers, at least 8 characters).';
      case 'otp_expired':
        return 'That code is invalid or has expired. Request a new one.';
      case 'over_email_send_rate_limit':
      case 'over_request_rate_limit':
        return 'Too many attempts. Please wait a minute and try again.';
      case 'same_password':
        return 'Your new password must be different from the old one.';
      case 'user_banned':
        return "This account is suspended or has been deleted, so it can't sign in.";
      default:
        return fallback;
    }
  }

  const pg = error as { code?: string; message?: string };
  if (pg.code === 'P0001' && pg.message) return pg.message;
  if (pg.code === '23505') return 'That already exists.';
  if (pg.code === '42501') return "You don't have permission to do that.";
  if (error instanceof TypeError && /network/i.test(error.message)) return 'No internet connection.';
  return fallback;
}

/**
 * True when the database refused an action for permission reasons: Row Level Security
 * (42501), or one of our checks for suspended accounts (P0001 "…suspended…", "Your account cannot…").
 */
export function isPermissionError(error: unknown): boolean {
  const pg = error as { code?: string; message?: string } | null;
  if (!pg) return false;
  if (pg.code === '42501') return true;
  return pg.code === 'P0001' && /suspended|your account cannot/i.test(pg.message ?? '');
}
