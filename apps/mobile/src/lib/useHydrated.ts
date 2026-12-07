import { useEffect, useState } from 'react';
import { useAppearanceStore } from '@/stores/appearanceStore';
import { useOnboardingStore } from '@/stores/onboardingStore';

const persistedStores = [useAppearanceStore, useOnboardingStore];

/** True once every persisted Zustand store has loaded from AsyncStorage. */
export function usePersistedStoresHydrated(): boolean {
  const [hydrated, setHydrated] = useState(() => persistedStores.every((s) => s.persist.hasHydrated()));

  useEffect(() => {
    if (hydrated) return;
    const check = () => setHydrated(persistedStores.every((s) => s.persist.hasHydrated()));
    const unsubs = persistedStores.map((s) => s.persist.onFinishHydration(check));
    check();
    return () => unsubs.forEach((u) => u());
  }, [hydrated]);

  return hydrated;
}
