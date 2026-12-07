import { useCallback } from 'react';
import { router, usePathname } from 'expo-router';
import { useAuth } from './AuthProvider';

/**
 * Wraps an action that needs a signed-in user (sell, favorite, chat, offer).
 * Guests are sent to sign-in and returned to the current screen afterwards.
 */
export function useRequireAuth() {
  const { session } = useAuth();
  const pathname = usePathname();

  return useCallback(
    (action: () => void) => {
      if (session) {
        action();
        return;
      }
      router.push({ pathname: '/sign-in', params: { redirect: pathname } });
    },
    [session, pathname],
  );
}
