// Native Google sign-in: the Google library returns an ID token, and Supabase verifies it
// (`signInWithIdToken`). No Google password ever reaches the app or our database.
//
// The library has native code that Expo Go doesn't include, so it's loaded lazily and the
// feature is off when that native code is missing (Expo Go, or a build made before the
// library was added) and until the client IDs are configured (docs/google-sign-in.md).
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { TurboModuleRegistry } from 'react-native';
import type * as GoogleSigninModule from '@react-native-google-signin/google-signin';
import { env } from '@/lib/env';
import { supabase } from '@/lib/supabase';

type Module = typeof GoogleSigninModule;
let cached: Module | null | undefined;
let configured = false;

function loadModule(): Module | null {
  if (cached !== undefined) return cached;
  if (
    Constants.executionEnvironment === ExecutionEnvironment.StoreClient ||
    !env.googleWebClientId ||
    // The library looks up its native module as soon as it's loaded and throws if it's
    // missing, so check first instead of letting that error reach the screen.
    TurboModuleRegistry.get('RNGoogleSignin') == null
  ) {
    cached = null;
    return null;
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cached = require('@react-native-google-signin/google-signin') as Module;
  } catch {
    cached = null;
  }
  return cached;
}

function googleSignin(): Module['GoogleSignin'] | null {
  const mod = loadModule();
  if (!mod) return null;
  if (!configured) {
    mod.GoogleSignin.configure({
      webClientId: env.googleWebClientId,
      iosClientId: env.googleIosClientId,
      offlineAccess: false,
    });
    configured = true;
  }
  return mod.GoogleSignin;
}

/** True when this build can offer "Continue with Google". */
export function isGoogleSignInAvailable(): boolean {
  return loadModule() !== null;
}

export class GoogleSignInError extends Error {}

/**
 * Shows Google's account picker and signs in to Pickle Hub with the chosen account.
 * Resolves false if the user cancelled. New accounts then go through profile setup.
 */
export async function signInWithGoogle(): Promise<boolean> {
  const mod = loadModule();
  const signin = googleSignin();
  if (!mod || !signin) throw new GoogleSignInError('Google sign-in is not available in this version of the app.');

  let response: Awaited<ReturnType<typeof signin.signIn>>;
  try {
    await signin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    response = await signin.signIn();
  } catch (e) {
    if (mod.isErrorWithCode(e)) {
      if (e.code === mod.statusCodes.SIGN_IN_CANCELLED) return false;
      if (e.code === mod.statusCodes.IN_PROGRESS) throw new GoogleSignInError('Google sign-in is already open.');
      if (e.code === mod.statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        throw new GoogleSignInError('Google Play services is missing or out of date on this phone.');
      }
    }
    throw new GoogleSignInError('Could not sign in with Google. Please try again.');
  }

  if (mod.isCancelledResponse(response)) return false;
  const idToken = mod.isSuccessResponse(response) ? response.data.idToken : null;
  if (!idToken) throw new GoogleSignInError('Google did not return a sign-in token. Please try again.');

  const { error } = await supabase.auth.signInWithIdToken({ provider: 'google', token: idToken });
  if (error) {
    // Let the next attempt show the account picker again.
    await signin.signOut().catch(() => undefined);
    throw error;
  }
  return true;
}

/**
 * Confirms it's really the owner before a sensitive action (account deletion) for accounts
 * without a password: shows the Google picker again and refreshes the session, but only if
 * the chosen Google account has the same email, so a different account is never signed in.
 * Resolves false if the user cancelled.
 */
export async function reauthenticateWithGoogle(expectedEmail: string): Promise<boolean> {
  const mod = loadModule();
  const signin = googleSignin();
  if (!mod || !signin) throw new GoogleSignInError('Google sign-in is not available in this version of the app.');

  // Sign out of Google first so the picker always appears instead of reusing a cached account.
  await signin.signOut().catch(() => undefined);
  let response: Awaited<ReturnType<typeof signin.signIn>>;
  try {
    await signin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    response = await signin.signIn();
  } catch (e) {
    if (mod.isErrorWithCode(e) && e.code === mod.statusCodes.SIGN_IN_CANCELLED) return false;
    throw new GoogleSignInError('Could not confirm with Google. Please try again.');
  }
  if (mod.isCancelledResponse(response)) return false;
  if (!mod.isSuccessResponse(response) || !response.data.idToken) {
    throw new GoogleSignInError('Google did not return a sign-in token. Please try again.');
  }
  if (response.data.user.email.toLowerCase() !== expectedEmail.toLowerCase()) {
    await signin.signOut().catch(() => undefined);
    throw new GoogleSignInError(`Choose the Google account you use for Pickle Hub (${expectedEmail}).`);
  }
  const { error } = await supabase.auth.signInWithIdToken({ provider: 'google', token: response.data.idToken });
  if (error) throw error;
  return true;
}

/** Forgets the Google account on this device so the picker shows next time. Never throws. */
export async function signOutOfGoogle(): Promise<void> {
  const signin = loadModule() ? googleSignin() : null;
  await signin?.signOut().catch(() => undefined);
}
