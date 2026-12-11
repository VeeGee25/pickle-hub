import { listingThumbPath } from '@/lib/storage';
import { supabase } from '@/lib/supabase';
import type { Brand, CategoryAttribute, ListingCard, ListingDetail, ListingStatus, SearchParams } from './types';

export const PAGE_SIZE = 20;

const CARD_COLUMNS =
  'id, seller_id, title, price_php, is_negotiable, condition, status, is_featured, published_at, created_at, category_id, brand_id, location_id, location_name, location_province, cover_path';

export type FeedSection = 'recent' | 'featured' | 'brand_new' | 'pre_owned';

export async function fetchFeed(section: FeedSection, limit = 10, signal?: AbortSignal): Promise<ListingCard[]> {
  let q = supabase.from('listing_cards').select(CARD_COLUMNS).eq('status', 'active');
  if (section === 'featured') q = q.eq('is_featured', true);
  if (section === 'brand_new') q = q.eq('condition', 'brand_new');
  if (section === 'pre_owned') q = q.neq('condition', 'brand_new');
  q = q.order('published_at', { ascending: false }).limit(limit);
  const { data, error } = await (signal ? q.abortSignal(signal) : q);
  if (error) throw error;
  return data as ListingCard[];
}

/** Same city first; falls back to the rest of the province. */
export async function fetchNearby(locationId: string, province: string | null, limit = 10): Promise<ListingCard[]> {
  const { data: sameCity, error } = await supabase
    .from('listing_cards')
    .select(CARD_COLUMNS)
    .eq('status', 'active')
    .eq('location_id', locationId)
    .order('published_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  if (sameCity.length >= limit || !province) return sameCity as ListingCard[];

  const { data: sameProvince, error: provinceError } = await supabase
    .from('listing_cards')
    .select(CARD_COLUMNS)
    .eq('status', 'active')
    .eq('location_province', province)
    .neq('location_id', locationId)
    .order('published_at', { ascending: false })
    .limit(limit - sameCity.length);
  if (provinceError) throw provinceError;
  return [...sameCity, ...sameProvince] as ListingCard[];
}

export async function fetchRecommended(limit = 10): Promise<ListingCard[]> {
  const { data, error } = await supabase.rpc('recommended_listings', { _limit: limit });
  if (error) throw error;
  return data as ListingCard[];
}

export async function searchListings(params: SearchParams, page: number, signal?: AbortSignal): Promise<ListingCard[]> {
  const q = supabase.rpc('search_listings', {
    _query: params.query?.trim() || undefined,
    _category_id: params.categoryId,
    _brand_ids: params.brandIds?.length ? params.brandIds : undefined,
    _conditions: params.conditions?.length ? params.conditions : undefined,
    _min_price: params.minPrice,
    _max_price: params.maxPrice,
    _location_id: params.locationId,
    _province: params.province,
    _attributes: params.attributes && Object.keys(params.attributes).length ? params.attributes : undefined,
    _sort: params.sort ?? (params.query?.trim() ? 'relevance' : 'newest'),
    _limit: PAGE_SIZE,
    _offset: page * PAGE_SIZE,
  });
  const { data, error } = await (signal ? q.abortSignal(signal) : q);
  if (error) throw error;
  return data as ListingCard[];
}

export interface Suggestion {
  kind: 'brand' | 'category' | 'listing';
  label: string;
  ref_id: string | null;
}

export async function fetchSuggestions(query: string, signal?: AbortSignal): Promise<Suggestion[]> {
  const q = supabase.rpc('search_suggestions', { _query: query });
  const { data, error } = await (signal ? q.abortSignal(signal) : q);
  if (error) throw error;
  return data as Suggestion[];
}

export async function fetchListing(id: string): Promise<ListingDetail | null> {
  const { data, error } = await supabase
    .from('listings')
    .select(
      `*,
       images:listing_images(*),
       location:locations(id, name, province),
       category:categories(id, name, slug),
       brand:brands(id, name),
       seller:profiles!listings_seller_id_fkey(id, username, display_name, avatar_path, rating_avg, rating_count, created_at)`,
    )
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const detail = data as ListingDetail;
  return { ...detail, images: [...detail.images].sort((x, y) => x.position - y.position) };
}

export async function fetchSimilar(
  listing: Pick<ListingDetail, 'id' | 'category_id'>,
  limit = 6,
): Promise<ListingCard[]> {
  const { data, error } = await supabase
    .from('listing_cards')
    .select(CARD_COLUMNS)
    .eq('status', 'active')
    .eq('category_id', listing.category_id)
    .neq('id', listing.id)
    .order('published_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data as ListingCard[];
}

export async function fetchMyListings(userId: string): Promise<ListingCard[]> {
  const { data, error } = await supabase
    .from('listing_cards')
    .select(CARD_COLUMNS)
    .eq('seller_id', userId)
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) throw error;
  return data as ListingCard[];
}

export async function fetchCategoryAttributes(categoryId: string): Promise<CategoryAttribute[]> {
  const { data, error } = await supabase
    .from('category_attributes')
    .select('*')
    .eq('category_id', categoryId)
    .order('sort_order');
  if (error) throw error;
  return data;
}

export async function fetchBrands(): Promise<Brand[]> {
  const { data, error } = await supabase.from('brands').select('*').eq('is_active', true).order('name');
  if (error) throw error;
  return data;
}

export async function setListingStatus(listingId: string, status: ListingStatus): Promise<void> {
  const { error } = await supabase.rpc('set_listing_status', { _listing_id: listingId, _status: status });
  if (error) throw error;
}

export async function publishListing(listingId: string): Promise<void> {
  const { error } = await supabase.rpc('publish_listing', { _listing_id: listingId });
  if (error) throw error;
}

/** Deletes a draft and its photos. Only drafts can be deleted (enforced by RLS). */
export async function deleteDraft(listing: Pick<ListingDetail, 'id' | 'images'>): Promise<void> {
  const { error } = await supabase.from('listings').delete().eq('id', listing.id).eq('status', 'draft');
  if (error) throw error;
  const paths = listing.images.map((i) => i.storage_path);
  if (paths.length) await supabase.storage.from('listing-images').remove([...paths, ...paths.map(listingThumbPath)]);
}

/** A seller's public listings (active first, then reserved and sold) for their profile page. */
export async function fetchUserListings(userId: string): Promise<ListingCard[]> {
  const { data, error } = await supabase
    .from('listing_cards')
    .select(CARD_COLUMNS)
    .eq('seller_id', userId)
    .in('status', ['active', 'reserved', 'sold'])
    .order('status', { ascending: true })
    .order('published_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  return data as ListingCard[];
}
