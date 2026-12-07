import { supabase } from '@/lib/supabase';
import type { ListingCard } from '@/features/listings/types';

export async function fetchFavoriteIds(): Promise<string[]> {
  const { data, error } = await supabase.from('favorites').select('listing_id');
  if (error) throw error;
  return data.map((f) => f.listing_id);
}

export async function fetchFavoriteListings(): Promise<ListingCard[]> {
  const { data: favs, error } = await supabase
    .from('favorites')
    .select('listing_id, created_at')
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) throw error;
  if (favs.length === 0) return [];
  const { data, error: cardsError } = await supabase
    .from('listing_cards')
    .select('*')
    .in(
      'id',
      favs.map((f) => f.listing_id),
    );
  if (cardsError) throw cardsError;
  // Keep "most recently saved first"; listings that became invisible simply drop out.
  const order = new Map(favs.map((f, i) => [f.listing_id, i]));
  return ([...data] as ListingCard[]).sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
}

export async function addFavorite(listingId: string): Promise<void> {
  const { error } = await supabase.from('favorites').insert({ listing_id: listingId });
  // A duplicate means it is already saved — the desired end state.
  if (error && error.code !== '23505') throw error;
}

export async function removeFavorite(listingId: string): Promise<void> {
  const { error } = await supabase.from('favorites').delete().eq('listing_id', listingId);
  if (error) throw error;
}
