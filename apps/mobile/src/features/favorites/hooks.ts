import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/AuthProvider';
import { addFavorite, fetchFavoriteIds, fetchFavoriteListings, removeFavorite } from './api';

export const favoriteKeys = {
  ids: (userId: string) => ['me', 'favorite-ids', userId] as const,
  list: (userId: string) => ['me', 'favorites', userId] as const,
};

export function useFavoriteIds() {
  const { userId } = useAuth();
  return useQuery({
    queryKey: favoriteKeys.ids(userId ?? ''),
    queryFn: fetchFavoriteIds,
    enabled: !!userId,
    select: (ids) => new Set(ids),
  });
}

export function useFavoriteListings() {
  const { userId } = useAuth();
  return useQuery({ queryKey: favoriteKeys.list(userId ?? ''), queryFn: fetchFavoriteListings, enabled: !!userId });
}

/** Optimistic toggle; rolls back if the server rejects it. */
export function useToggleFavorite() {
  const { userId } = useAuth();
  const qc = useQueryClient();
  const idsKey = favoriteKeys.ids(userId ?? '');

  return useMutation({
    mutationFn: ({ listingId, saved }: { listingId: string; saved: boolean }) =>
      saved ? removeFavorite(listingId) : addFavorite(listingId),
    onMutate: async ({ listingId, saved }) => {
      await qc.cancelQueries({ queryKey: idsKey });
      const previous = qc.getQueryData<string[]>(idsKey);
      qc.setQueryData<string[]>(idsKey, (ids = []) =>
        saved ? ids.filter((id) => id !== listingId) : [...ids, listingId],
      );
      return { previous };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.previous) qc.setQueryData(idsKey, ctx.previous);
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: idsKey });
      void qc.invalidateQueries({ queryKey: favoriteKeys.list(userId ?? '') });
      void qc.invalidateQueries({ queryKey: ['me', 'recommended'] });
    },
  });
}
