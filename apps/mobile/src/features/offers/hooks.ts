import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/AuthProvider';
import { listingKeys } from '@/features/listings/hooks';
import { dealKeys, messagingKeys } from '@/features/messaging/hooks';
import {
  countPendingOffersForListing,
  fetchConversationOffers,
  fetchMyOffers,
  makeOffer,
  respondToOffer,
  type OfferAction,
} from './api';

export const offerKeys = {
  mine: (side: 'buyer' | 'seller') => ['me', 'offers', side] as const,
  pendingForListing: (listingId: string) => ['me', 'listing-pending-offers', listingId] as const,
};

export function useConversationOffers(conversationId: string | undefined) {
  return useQuery({
    queryKey: dealKeys.conversationOffers(conversationId ?? ''),
    queryFn: () => fetchConversationOffers(conversationId!),
    enabled: !!conversationId,
  });
}

export function useMyOffers(side: 'buyer' | 'seller') {
  const { userId } = useAuth();
  return useQuery({
    queryKey: offerKeys.mine(side),
    queryFn: () => fetchMyOffers(userId!, side),
    enabled: !!userId,
  });
}

export function usePendingOfferCount(listingId: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: offerKeys.pendingForListing(listingId ?? ''),
    queryFn: () => countPendingOffersForListing(listingId!),
    enabled: !!listingId && enabled,
  });
}

/** Anything an offer change can affect: the chat, offer lists, deal banner, listing status. */
function useInvalidateDeals() {
  const qc = useQueryClient();
  return (conversationId?: string | null) => {
    if (conversationId) {
      void qc.invalidateQueries({ queryKey: dealKeys.conversationOffers(conversationId) });
      void qc.invalidateQueries({ queryKey: dealKeys.conversationTransaction(conversationId) });
      void qc.invalidateQueries({ queryKey: messagingKeys.messages(conversationId) });
      void qc.invalidateQueries({ queryKey: messagingKeys.conversation(conversationId) });
    }
    void qc.invalidateQueries({ queryKey: ['me', 'offers'] });
    void qc.invalidateQueries({ queryKey: ['me', 'listing-pending-offers'] });
    void qc.invalidateQueries({ queryKey: ['me', 'transactions'] });
    void qc.invalidateQueries({ queryKey: messagingKeys.inbox });
    void qc.invalidateQueries({ queryKey: listingKeys.all });
    void qc.invalidateQueries({ queryKey: ['me', 'listings'] });
  };
}

export function useMakeOffer() {
  const invalidate = useInvalidateDeals();
  return useMutation({
    mutationFn: (input: { listingId: string; amount: number }) => makeOffer(input.listingId, input.amount),
    onSuccess: (offer) => invalidate(offer.conversation_id),
  });
}

export function useRespondToOffer() {
  const invalidate = useInvalidateDeals();
  return useMutation({
    mutationFn: (input: { offerId: string; action: OfferAction; counterAmount?: number; conversationId: string }) =>
      respondToOffer(input.offerId, input.action, input.counterAmount),
    onSettled: (_data, _error, input) => invalidate(input.conversationId),
  });
}
