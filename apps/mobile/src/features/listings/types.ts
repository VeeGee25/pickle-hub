import type { Database, Tables } from '@picklehub/shared/database';

type ListingCardRow = Database['public']['Views']['listing_cards']['Row'];
type Required<T, K extends keyof T> = Omit<T, K> & { [P in K]-?: NonNullable<T[P]> };
/** Postgres reports every view column as nullable; these are NOT NULL in the base tables. */
export type ListingCard = Required<
  ListingCardRow,
  | 'id'
  | 'seller_id'
  | 'title'
  | 'price_php'
  | 'is_negotiable'
  | 'condition'
  | 'status'
  | 'is_featured'
  | 'created_at'
  | 'category_id'
  | 'location_id'
  | 'location_name'
>;
export type Listing = Tables<'listings'>;
export type ListingImage = Tables<'listing_images'>;
export type CategoryAttribute = Tables<'category_attributes'>;
export type Brand = Tables<'brands'>;
export type ListingStatus = Database['public']['Enums']['listing_status'];

export interface SellerSummary {
  id: string;
  username: string | null;
  display_name: string | null;
  avatar_path: string | null;
  rating_avg: number;
  rating_count: number;
  created_at: string;
}

export interface ListingDetail extends Listing {
  images: ListingImage[];
  location: { id: string; name: string; province: string | null } | null;
  category: { id: string; name: string; slug: string } | null;
  brand: { id: string; name: string } | null;
  seller: SellerSummary | null;
}

export type SearchSort = 'newest' | 'price_asc' | 'price_desc' | 'relevance';

export interface SearchParams {
  query?: string;
  categoryId?: string;
  brandIds?: string[];
  conditions?: Database['public']['Enums']['listing_condition'][];
  minPrice?: number;
  maxPrice?: number;
  locationId?: string;
  province?: string;
  attributes?: Record<string, string | number | boolean>;
  sort?: SearchSort;
}
