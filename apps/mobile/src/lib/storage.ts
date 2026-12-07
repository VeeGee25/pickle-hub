import { supabase } from './supabase';

export type PublicBucket = 'avatars' | 'listing-images';

/** Public URL for an object in a public bucket (cached by expo-image). */
export function publicUrl(bucket: PublicBucket, path: string | null | undefined): string | null {
  if (!path) return null;
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

export const listingImageUrl = (path: string | null | undefined) => publicUrl('listing-images', path);
export const avatarUrl = (path: string | null | undefined) => publicUrl('avatars', path);
