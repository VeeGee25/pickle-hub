import { useCallback } from 'react';
import { Alert } from 'react-native';
import { useMyProfile } from '@/features/profile/hooks';
import { useRequireAuth } from './useRequireAuth';

/** What a suspended account can't do, worded to finish "you can't … right now". */
export type RestrictedAction =
  | 'sell items'
  | 'edit listings'
  | 'chat'
  | 'send messages'
  | 'make offers'
  | 'respond to offers'
  | 'update deals'
  | 'leave reviews'
  | 'edit your profile';

export function suspendedMessage(action: RestrictedAction): string {
  return (
    `Your account is suspended, so you can't ${action} right now. ` +
    'You can still browse, read your messages, report problems and block users.'
  );
}

export function showSuspendedAlert(action: RestrictedAction) {
  Alert.alert('Account suspended', suspendedMessage(action), [{ text: 'OK' }]);
}

/**
 * Wraps an action a suspended account isn't allowed to take (the database rejects it
 * too). Guests go to sign-in, suspended accounts get a pop-up straight away and the
 * action never starts, everyone else continues.
 */
export function useRequireActive() {
  const requireAuth = useRequireAuth();
  const profile = useMyProfile();
  const suspended = profile.data?.status === 'suspended';
  const { refetch } = profile;

  const guard = useCallback(
    (action: RestrictedAction, run: () => void) => {
      requireAuth(() => {
        if (suspended) {
          showSuspendedAlert(action);
          // Picks up a restore that happened while the app was open.
          void refetch();
          return;
        }
        run();
      });
    },
    [requireAuth, suspended, refetch],
  );

  return guard;
}

/** True while the signed-in account is suspended (for swapping in locked UI, e.g. the chat composer). */
export function useIsSuspended(): boolean {
  return useMyProfile().data?.status === 'suspended';
}
