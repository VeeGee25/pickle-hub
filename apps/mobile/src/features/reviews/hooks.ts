import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ReviewInput } from '@picklehub/shared';
import { useAuth } from '@/features/auth/AuthProvider';
import { fetchMyDealReview, fetchUserReviews, submitReview } from './api';

export const reviewKeys = {
  user: (userId: string) => ['public', 'reviews', userId] as const,
  mine: (transactionId: string) => ['me', 'deal-review', transactionId] as const,
};

export function useUserReviews(userId: string | undefined) {
  return useQuery({
    queryKey: reviewKeys.user(userId ?? ''),
    queryFn: () => fetchUserReviews(userId!),
    enabled: !!userId,
  });
}

export function useMyDealReview(transactionId: string | undefined, enabled = true) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: reviewKeys.mine(transactionId ?? ''),
    queryFn: () => fetchMyDealReview(transactionId!, userId!),
    enabled: enabled && !!transactionId && !!userId,
  });
}

export function useSubmitReview(transactionId: string, revieweeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: ReviewInput) => submitReview(transactionId, input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: reviewKeys.mine(transactionId) });
      void qc.invalidateQueries({ queryKey: reviewKeys.user(revieweeId) });
      void qc.invalidateQueries({ queryKey: ['public', 'user', revieweeId] });
    },
  });
}
