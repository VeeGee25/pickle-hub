import { listingDetailsSchema, listingPricingSchema } from '@picklehub/shared';
import { File } from 'expo-file-system';
import { publishListing } from '@/features/listings/api';
import { listingThumbPath } from '@/lib/storage';
import { supabase } from '@/lib/supabase';
import { uuidv4 } from '@/lib/uuid';
import { useListingDraftStore, type ListingDraft } from './draftStore';
import { makeThumbnail } from './images';

export class DraftValidationError extends Error {}

function toRow(d: ListingDraft) {
  const details = listingDetailsSchema.safeParse({
    title: d.title,
    categoryId: d.categoryId,
    brandId: d.brandId,
    brandOther: d.brandId ? null : d.brandOther.trim() || null,
    model: d.model.trim() || null,
    condition: d.condition,
    description: d.description,
  });
  if (!details.success) throw new DraftValidationError(details.error.issues[0]?.message ?? 'Check the item details');
  const pricing = listingPricingSchema.safeParse({
    price: d.price,
    isNegotiable: d.isNegotiable,
    locationId: d.locationId,
    deliveryOptions: d.deliveryOptions,
  });
  if (!pricing.success)
    throw new DraftValidationError(pricing.error.issues[0]?.message ?? 'Check the price and location');

  const v = { ...details.data, ...pricing.data };
  return {
    category_id: v.categoryId,
    brand_id: v.brandId,
    brand_other: v.brandOther,
    model: v.model,
    title: v.title,
    description: v.description,
    condition: v.condition,
    attributes: d.attributes,
    price_php: v.price,
    is_negotiable: v.isNegotiable,
    location_id: v.locationId,
    delivery_options: v.deliveryOptions,
  };
}

/**
 * Best effort: a missing thumbnail only means cards load the full photo instead
 * (ListingThumbnail falls back), so a failure here never fails the save.
 */
async function uploadThumbnail(path: string, uri: string, width: number, height: number) {
  try {
    const thumbUri = await makeThumbnail(uri, width, height);
    const bytes = await new File(thumbUri).arrayBuffer();
    await supabase.storage
      .from('listing-images')
      .upload(listingThumbPath(path), bytes, { contentType: 'image/jpeg', upsert: false });
  } catch {
    // Ignored on purpose; see above.
  }
}

/**
 * Saves the draft to the server (create or update), uploads new photos, syncs
 * photo order, and optionally publishes. Progress is written back to the store
 * after each step, so a retry after a network failure never duplicates the
 * listing or re-uploads finished photos.
 */
export async function saveListing({ publish }: { publish: boolean }): Promise<string> {
  const store = useListingDraftStore.getState();
  const draft: ListingDraft = { ...store };
  const row = toRow(draft);

  if (publish && draft.images.length === 0) {
    throw new DraftValidationError('Add at least one photo before publishing.');
  }

  const { data: auth } = await supabase.auth.getUser();
  const userId = auth.user?.id;
  if (!userId) throw new DraftValidationError('Please sign in again.');

  // 1. Create or update the listing row.
  let listingId = draft.listingId;
  if (!listingId) {
    const { data, error } = await supabase.from('listings').insert(row).select('id, status').single();
    if (error) throw error;
    listingId = data.id;
    store.update({ listingId, listingStatus: data.status });
  } else {
    const { error } = await supabase.from('listings').update(row).eq('id', listingId);
    if (error) throw error;
  }

  // 2. Upload photos that aren't on the server yet.
  for (const image of draft.images) {
    if (image.path) continue;
    const path = `${userId}/${listingId}/${uuidv4()}.jpg`;
    const bytes = await new File(image.uri).arrayBuffer();
    const { error } = await supabase.storage
      .from('listing-images')
      .upload(path, bytes, { contentType: 'image/jpeg', upsert: false });
    if (error) throw error;
    await uploadThumbnail(path, image.uri, image.width, image.height);
    // Record progress immediately (never mutate store objects in place).
    const current = useListingDraftStore.getState().images;
    store.update({ images: current.map((i) => (i.key === image.key ? { ...i, path } : i)) });
  }

  // 3. Save photo order atomically; delete photos the seller removed.
  const ordered = useListingDraftStore.getState().images;
  const { data: removed, error: syncError } = await supabase.rpc('sync_listing_images', {
    _listing_id: listingId,
    _images: ordered.map((i) => ({ path: i.path, width: i.width || null, height: i.height || null })),
  });
  if (syncError) throw syncError;
  if (removed?.length) {
    await supabase.storage.from('listing-images').remove([...removed, ...removed.map(listingThumbPath)]);
  }

  // 4. Go live.
  const status = useListingDraftStore.getState().listingStatus;
  if (publish && (status === 'draft' || status === 'archived' || status === null)) {
    await publishListing(listingId);
  }
  return listingId;
}
