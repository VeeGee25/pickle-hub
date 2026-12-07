import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

const MAX_RECENT = 8;

/** Recent search terms are kept on the device only. */
interface RecentSearchState {
  terms: string[];
  add: (term: string) => void;
  remove: (term: string) => void;
  clear: () => void;
}

export const useRecentSearchStore = create<RecentSearchState>()(
  persist(
    (set) => ({
      terms: [],
      add: (term) => {
        const t = term.trim();
        if (t.length < 2) return;
        set((s) => ({
          terms: [t, ...s.terms.filter((x) => x.toLowerCase() !== t.toLowerCase())].slice(0, MAX_RECENT),
        }));
      },
      remove: (term) => set((s) => ({ terms: s.terms.filter((x) => x !== term) })),
      clear: () => set({ terms: [] }),
    }),
    { name: 'picklehub.recent-searches', storage: createJSONStorage(() => AsyncStorage) },
  ),
);
