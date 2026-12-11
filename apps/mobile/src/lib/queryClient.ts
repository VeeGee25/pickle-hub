import { AppState, type AppStateStatus } from 'react-native';
import { focusManager, MutationCache, onlineManager, QueryClient } from '@tanstack/react-query';
import * as Network from 'expo-network';
import { isPermissionError } from './errors';

export const queryClient = new QueryClient({
  // A permission error usually means the account's status changed (e.g. suspended) while
  // the app was open: reload the profile so the in-app suspension checks catch up.
  mutationCache: new MutationCache({
    onError: (error) => {
      if (isPermissionError(error)) void queryClient.invalidateQueries({ queryKey: ['me', 'profile'] });
    },
  }),
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      retry: (failureCount, error) => failureCount < 2 && !isClientError(error),
      refetchOnWindowFocus: true,
    },
    mutations: { retry: false },
  },
});

/** Errors caused by the request itself (validation, permission) are not worth retrying. */
function isClientError(error: unknown): boolean {
  const code = (error as { code?: string } | null)?.code;
  return typeof code === 'string' && /^(PGRST|22|23|42|P0001)/.test(code);
}

// Refetch stale queries when the app returns to the foreground.
function onAppStateChange(status: AppStateStatus) {
  focusManager.setFocused(status === 'active');
}
AppState.addEventListener('change', onAppStateChange);

// Pause queries/mutations while offline and resume automatically when back online.
onlineManager.setEventListener((setOnline) => {
  const subscription = Network.addNetworkStateListener((state) => {
    setOnline(state.isConnected !== false);
  });
  return () => subscription.remove();
});
