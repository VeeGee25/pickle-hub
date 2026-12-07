import { useCallback } from 'react';
import { Alert } from 'react-native';
import { router } from 'expo-router';
import { useRequireAuth } from '@/features/auth/useRequireAuth';
import { useMyProfile } from '@/features/profile/hooks';
import type { ListingDetail } from '@/features/listings/types';
import { draftHasContent, useListingDraftStore } from './draftStore';

/** Entry points into the listing form: a new listing (resuming any local draft) or editing an existing one. */
export function useStartSelling() {
  const requireAuth = useRequireAuth();
  const profile = useMyProfile();

  const startNew = useCallback(() => {
    requireAuth(() => {
      const draft = useListingDraftStore.getState();
      const begin = () => {
        draft.reset({ locationId: profile.data?.location_id ?? null });
        router.push('/listing-form/photos');
      };
      if (draftHasContent(draft) && !draft.listingId) {
        Alert.alert('Continue your listing?', 'You have an unfinished listing on this device.', [
          { text: 'Start new', style: 'destructive', onPress: begin },
          { text: 'Continue', onPress: () => router.push('/listing-form/photos') },
        ]);
      } else {
        begin();
      }
    });
  }, [requireAuth, profile.data?.location_id]);

  const edit = useCallback((listing: ListingDetail) => {
    useListingDraftStore.getState().loadListing(listing);
    router.push('/listing-form/photos');
  }, []);

  return { startNew, edit };
}
