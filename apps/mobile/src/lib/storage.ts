import { supabase } from './supabase';

export type PublicBucket = 'avatars' | 'listing-images';

/** Public URL for an object in a public bucket (cached by expo-image). */
export function publicUrl(bucket: PublicBucket, path: string | null | undefined): string | null {
  if (!path) return null;
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

export const listingImageUrl = (path: string | null | undefined) => publicUrl('listing-images', path);
export const avatarUrl = (path: string | null | undefined) => publicUrl('avatars', path);

/**
 * Where a listing photo's thumbnail lives: `<seller>/<listing>/<file>.jpg` →
 * `<seller>/<listing>/thumbs/<file>.jpg`. Thumbnails are uploaded with the photo
 * (480px on the short edge) and used for cards and small covers.
 */
export function listingThumbPath(path: string): string {
  const slash = path.lastIndexOf('/');
  return `${path.slice(0, slash)}/thumbs/${path.slice(slash + 1)}`;
}

export const listingThumbUrl = (path: string | null | undefined) =>
  path ? publicUrl('listing-images', listingThumbPath(path)) : null;
