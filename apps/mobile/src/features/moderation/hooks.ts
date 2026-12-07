import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ReportInput, ReportTarget } from '@picklehub/shared';
import { useAuth } from '@/features/auth/AuthProvider';
import { blockUser, fetchBlockedUsers, fetchBlockStatus, submitReport, unblockUser } from './api';

export const moderationKeys = {
  blockStatus: (userId: string) => ['me', 'block-status', userId] as const,
  blocked: ['me', 'blocked-users'] as const,
};

export function useBlockStatus(userId: string | undefined) {
  const { userId: me } = useAuth();
  return useQuery({
    queryKey: moderationKeys.blockStatus(userId ?? ''),
    queryFn: () => fetchBlockStatus(userId!),
    enabled: !!userId && !!me && userId !== me,
  });
}

export function useBlockedUsers() {
  return useQuery({ queryKey: moderationKeys.blocked, queryFn: fetchBlockedUsers });
}

/** Block or unblock; refreshes everything that depends on it (chats, offers, lists). */
export function useSetBlocked() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, block }: { userId: string; block: boolean }) =>
      block ? blockUser(userId) : unblockUser(userId),
    onSuccess: (_d, { userId }) => {
      void qc.invalidateQueries({ queryKey: moderationKeys.blockStatus(userId) });
      void qc.invalidateQueries({ queryKey: moderationKeys.blocked });
      void qc.invalidateQueries({ queryKey: ['me', 'inbox'] });
      void qc.invalidateQueries({ queryKey: ['me', 'conversation-offers'] });
    },
  });
}

export function useSubmitReport() {
  return useMutation({
    mutationFn: ({ target, targetId, input }: { target: ReportTarget; targetId: string; input: ReportInput }) =>
      submitReport(target, targetId, input),
  });
}
