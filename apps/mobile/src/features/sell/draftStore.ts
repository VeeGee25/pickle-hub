import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { DeliveryOption, ListingCondition } from '@picklehub/shared';
import type { ListingDetail, ListingStatus } from '@/features/listings/types';
import { listingImageUrl } from '@/lib/storage';

export interface DraftImage {
  key: string;
  /** Local file URI (new photo) or public URL (already uploaded). */
  uri: string;
  width: number;
  height: number;
  /** Storage path once uploaded. */
  path?: string;
}

export type AttributeValue = string | number | boolean;

export interface ListingDraft {
  /** Server listing id once the draft has been saved (or when editing). */
  listingId: string | null;
  listingStatus: ListingStatus | null;
  images: DraftImage[];
  categoryId: string | null;
  title: string;
  brandId: string | null;
  brandOther: string;
  model: string;
  condition: ListingCondition | null;
  description: string;
  attributes: Record<string, AttributeValue>;
  price: string;
  isNegotiable: boolean;
  locationId: string | null;
  deliveryOptions: DeliveryOption[];
}

const EMPTY: ListingDraft = {
  listingId: null,
  listingStatus: null,
  images: [],
  categoryId: null,
  title: '',
  brandId: null,
  brandOther: '',
  model: '',
  condition: null,
  description: '',
  attributes: {},
  price: '',
  isNegotiable: true,
  locationId: null,
  deliveryOptions: ['meetup'],
};

interface DraftState extends ListingDraft {
  update: (patch: Partial<ListingDraft>) => void;
  setCategory: (categoryId: string) => void;
  reset: (defaults?: Partial<ListingDraft>) => void;
  loadListing: (listing: ListingDetail) => void;
}

/** The in-progress listing form. Persisted so work survives app restarts. */
export const useListingDraftStore = create<DraftState>()(
  persist(
    (set, get) => ({
      ...EMPTY,
      update: (patch) => set(patch),
      setCategory: (categoryId) => {
        // Category-specific specifications don't carry over to another category.
        if (get().categoryId !== categoryId) set({ categoryId, attributes: {} });
      },
      reset: (defaults) => set({ ...EMPTY, ...defaults }),
      loadListing: (l) =>
        set({
          listingId: l.id,
          listingStatus: l.status,
          images: l.images.map((img) => ({
            key: img.id,
            uri: listingImageUrl(img.storage_path) ?? '',
            width: img.width ?? 0,
            height: img.height ?? 0,
            path: img.storage_path,
          })),
          categoryId: l.category_id,
          title: l.title,
          brandId: l.brand_id,
          brandOther: l.brand_other ?? '',
          model: l.model ?? '',
          condition: l.condition,
          description: l.description,
          attributes: (l.attributes ?? {}) as Record<string, AttributeValue>,
          price: String(l.price_php),
          isNegotiable: l.is_negotiable,
          locationId: l.location_id,
          deliveryOptions: l.delivery_options as DeliveryOption[],
        }),
    }),
    {
      name: 'picklehub.listing-draft',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ update: _u, setCategory: _s, reset: _r, loadListing: _l, ...draft }) => draft,
    },
  ),
);

export function draftHasContent(d: ListingDraft): boolean {
  return d.images.length > 0 || d.title.length > 0 || d.categoryId !== null;
}
