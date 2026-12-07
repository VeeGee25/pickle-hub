import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/AuthProvider';
import { messagingKeys } from '@/features/messaging/hooks';
import {
  fetchNotifications,
  fetchPreferences,
  markNotificationsRead,
  updatePreferences,
  type NotificationPreferences,
  type PreferenceKey,
} from './api';

export const notificationKeys = {
  list: ['me', 'notifications'] as const,
  preferences: ['me', 'notification-preferences'] as const,
};

export function useNotifications() {
  const { userId } = useAuth();
  return useQuery({ queryKey: notificationKeys.list, queryFn: fetchNotifications, enabled: !!userId });
}

export function useMarkNotificationsRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ids?: string[]) => markNotificationsRead(ids),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: notificationKeys.list });
      void qc.invalidateQueries({ queryKey: messagingKeys.unread });
    },
  });
}

export function useNotificationPreferences() {
  const { userId } = useAuth();
  return useQuery({ queryKey: notificationKeys.preferences, queryFn: fetchPreferences, enabled: !!userId });
}

export function useUpdateNotificationPreference() {
  const qc = useQueryClient();
  const { userId } = useAuth();
  return useMutation({
    mutationFn: (input: { key: PreferenceKey; value: boolean }) =>
      updatePreferences(userId!, { [input.key]: input.value }),
    onMutate: async ({ key, value }) => {
      await qc.cancelQueries({ queryKey: notificationKeys.preferences });
      const previous = qc.getQueryData<NotificationPreferences | null>(notificationKeys.preferences);
      qc.setQueryData<NotificationPreferences | null>(notificationKeys.preferences, (old) =>
        old ? { ...old, [key]: value } : old,
      );
      return { previous };
    },
    onError: (_e, _v, context) => qc.setQueryData(notificationKeys.preferences, context?.previous),
    onSettled: () => void qc.invalidateQueries({ queryKey: notificationKeys.preferences }),
  });
}
