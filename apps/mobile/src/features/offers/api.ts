import type { Tables } from '@picklehub/shared/database';
import { supabase } from '@/lib/supabase';

export type Offer = Tables<'offers'>;
export type OfferAction = 'accept' | 'decline' | 'counter' | 'withdraw';

export interface OfferWithListing extends Offer {
  listing: { id: string; title: string; price_php: number; status: Tables<'listings'>['status'] } | null;
  buyer: { id: string; username: string; display_name: string } | null;
  seller: { id: string; username: string; display_name: string } | null;
}

export async function makeOffer(listingId: string, amount: number): Promise<Offer> {
  const { data, error } = await supabase.rpc('make_offer', { _listing_id: listingId, _amount: amount }).single();
  if (error) throw error;
  return data as Offer;
}

/** Returns the new transaction id when an offer is accepted. */
export async function respondToOffer(
  offerId: string,
  action: OfferAction,
  counterAmount?: number,
): Promise<string | null> {
  const { data, error } = await supabase.rpc('respond_to_offer', {
    _offer_id: offerId,
    _action: action,
    _counter_amount: counterAmount,
  });
  if (error) throw error;
  return (data as string | null) ?? null;
}

export async function fetchConversationOffers(conversationId: string): Promise<Offer[]> {
  const { data, error } = await supabase
    .from('offers')
    .select('*')
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: true });
  if (error) throw error;
  return data;
}

const OFFER_LIST_SELECT = `*,
  listing:listings!offers_listing_id_fkey(id, title, price_php, status),
  buyer:profiles!offers_buyer_id_fkey(id, username, display_name),
  seller:profiles!offers_seller_id_fkey(id, username, display_name)`;

/** Offers the user made (as buyer) or received (as seller), newest first. Counter rows included. */
export async function fetchMyOffers(myId: string, side: 'buyer' | 'seller'): Promise<OfferWithListing[]> {
  const { data, error } = await supabase
    .from('offers')
    .select(OFFER_LIST_SELECT)
    .eq(side === 'buyer' ? 'buyer_id' : 'seller_id', myId)
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  return data as unknown as OfferWithListing[];
}

export async function countPendingOffersForListing(listingId: string): Promise<number> {
  const { count, error } = await supabase
    .from('offers')
    .select('id', { count: 'exact', head: true })
    .eq('listing_id', listingId)
    .eq('status', 'pending');
  if (error) throw error;
  return count ?? 0;
}
