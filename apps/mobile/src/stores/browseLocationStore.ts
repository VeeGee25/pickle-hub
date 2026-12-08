import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/** The location used for "Nearby" on Home. Defaults to the profile location when unset. */
interface BrowseLocationState {
  locationId: string | null;
  setLocationId: (id: string | null) => void;
  /** Home offers automatic detection once; after that it's available from the location picker. */
  autoDetectOffered: boolean;
  setAutoDetectOffered: () => void;
}

export const useBrowseLocationStore = create<BrowseLocationState>()(
  persist(
    (set) => ({
      locationId: null,
      setLocationId: (locationId) => set({ locationId }),
      autoDetectOffered: false,
      setAutoDetectOffered: () => set({ autoDetectOffered: true }),
    }),
    {
      name: 'picklehub.browse-location',
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);
