import { useState } from 'react';
import { Image, type ImageProps } from 'expo-image';
import { listingImageUrl, listingThumbUrl } from '@/lib/storage';

interface ListingThumbnailProps extends Omit<ImageProps, 'source'> {
  /** The full photo's storage path (listing_images.storage_path / cover_path). */
  path: string;
}

/**
 * A listing photo at card size. Loads the small thumbnail; photos uploaded before
 * thumbnails existed (or whose thumbnail failed to upload) fall back to the full photo.
 */
export function ListingThumbnail({ path, ...props }: ListingThumbnailProps) {
  const [failedPath, setFailedPath] = useState<string | null>(null);
  const useFull = failedPath === path;
  const uri = useFull ? listingImageUrl(path) : listingThumbUrl(path);
  return (
    <Image
      {...props}
      source={uri ? { uri } : null}
      onError={(event) => {
        if (!useFull) setFailedPath(path);
        props.onError?.(event);
      }}
    />
  );
}
