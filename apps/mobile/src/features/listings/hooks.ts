import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/AuthProvider';
import {
  deleteDraft,
  fetchBrands,
  fetchCategoryAttributes,
  fetchFeed,
  fetchListing,
  fetchMyListings,
  fetchNearby,
  fetchRecommended,
  fetchSimilar,
  fetchSuggestions,
  PAGE_SIZE,
  publishListing,
  searchListings,
  setListingStatus,
  type FeedSection,
} from './api';
import type { ListingDetail, ListingStatus, SearchParams } from './types';

export const listingKeys = {
  all: ['public', 'listings'] as const,
  feed: (section: FeedSection) => ['public', 'listings', 'feed', section] as const,
  nearby: (locationId: string) => ['public', 'listings', 'nearby', locationId] as const,
  search: (params: SearchParams) => ['public', 'listings', 'search', params] as const,
  suggestions: (q: string) => ['public', 'suggestions', q] as const,
  detail: (id: string) => ['public', 'listings', 'detail', id] as const,
  similar: (id: string) => ['public', 'listings', 'similar', id] as const,
  attributes: (categoryId: string) => ['public', 'category-attributes', categoryId] as const,
  brands: ['public', 'brands'] as const,
  recommended: (userId: string) => ['me', 'recommended', userId] as const,
  mine: (userId: string) => ['me', 'listings', userId] as const,
};

export function useFeed(section: FeedSection) {
  return useQuery({ queryKey: listingKeys.feed(section), queryFn: ({ signal }) => fetchFeed(section, 10, signal) });
}

export function useNearby(locationId: string | null | undefined, province: string | null | undefined) {
  return useQuery({
    queryKey: listingKeys.nearby(locationId ?? ''),
    queryFn: () => fetchNearby(locationId!, province ?? null),
    enabled: !!locationId,
  });
}

export function useRecommended() {
  const { userId } = useAuth();
  return useQuery({
    queryKey: listingKeys.recommended(userId ?? ''),
    queryFn: () => fetchRecommended(),
    enabled: !!userId,
  });
}

export function useSearch(params: SearchParams) {
  return useInfiniteQuery({
    queryKey: listingKeys.search(params),
    queryFn: ({ pageParam, signal }) => searchListings(params, pageParam, signal),
    initialPageParam: 0,
    getNextPageParam: (lastPage, pages) => (lastPage.length === PAGE_SIZE ? pages.length : undefined),
  });
}

export function useSuggestions(query: string) {
  const q = query.trim();
  return useQuery({
    queryKey: listingKeys.suggestions(q.toLowerCase()),
    queryFn: ({ signal }) => fetchSuggestions(q, signal),
    enabled: q.length >= 2,
    staleTime: 60_000,
  });
}

export function useListing(id: string | undefined) {
  return useQuery({ queryKey: listingKeys.detail(id ?? ''), queryFn: () => fetchListing(id!), enabled: !!id });
}

export function useSimilar(listing: ListingDetail | null | undefined) {
  return useQuery({
    queryKey: listingKeys.similar(listing?.id ?? ''),
    queryFn: () => fetchSimilar(listing!),
    enabled: !!listing,
  });
}

export function useCategoryAttributes(categoryId: string | null | undefined) {
  return useQuery({
    queryKey: listingKeys.attributes(categoryId ?? ''),
    queryFn: () => fetchCategoryAttributes(categoryId!),
    enabled: !!categoryId,
    staleTime: 30 * 60_000,
  });
}

export function useBrands() {
  return useQuery({ queryKey: listingKeys.brands, queryFn: fetchBrands, staleTime: 30 * 60_000 });
}

export function useMyListings() {
  const { userId } = useAuth();
  return useQuery({
    queryKey: listingKeys.mine(userId ?? ''),
    queryFn: () => fetchMyListings(userId!),
    enabled: !!userId,
  });
}

/** Invalidate everything that might show a listing after it changes. */
export function useInvalidateListings() {
  const qc = useQueryClient();
  const { userId } = useAuth();
  return (listingId?: string) =>
    Promise.all([
      qc.invalidateQueries({ queryKey: listingKeys.all }),
      userId ? qc.invalidateQueries({ queryKey: listingKeys.mine(userId) }) : null,
      listingId ? qc.invalidateQueries({ queryKey: listingKeys.detail(listingId) }) : null,
    ]);
}

export function useSetListingStatus() {
  const invalidate = useInvalidateListings();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: ListingStatus }) => setListingStatus(id, status),
    onSuccess: (_d, { id }) => invalidate(id),
  });
}

export function usePublishListing() {
  const invalidate = useInvalidateListings();
  return useMutation({ mutationFn: publishListing, onSuccess: (_d, id) => invalidate(id) });
}

export function useDeleteDraft() {
  const invalidate = useInvalidateListings();
  return useMutation({ mutationFn: deleteDraft, onSuccess: () => invalidate() });
}
