import { useCallback, useEffect, useState } from 'react';
import { RefreshControl, View } from 'react-native';
import { router } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { Screen } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { CategoryList } from '@/features/catalog/CategoryList';
import { HomeHeader } from '@/features/home/components/HomeHeader';
import { MarketplaceSearch } from '@/features/home/components/MarketplaceSearch';
import { RecentlyListedSection } from '@/features/home/components/RecentlyListedSection';
import { SellerPromoCard } from '@/features/home/components/SellerPromoCard';
import { ListingRail } from '@/features/listings/components/ListingRail';
import { useFeed, useNearby, useRecommended } from '@/features/listings/hooks';
import { useDetectLocation } from '@/features/location/useDetectLocation';
import { useUnreadCounts } from '@/features/messaging/hooks';
import { useLocation, useMyProfile } from '@/features/profile/hooks';
import { useStartSelling } from '@/features/sell/useStartSelling';
import { SuspendedNotice } from '@/features/profile/components/SuspendedNotice';
import { useBrowseLocationStore } from '@/stores/browseLocationStore';

/**
 * The first time Home opens without a chosen browsing location, ask for location
 * permission and use the detected city for "Nearby". If it's refused or no city matches,
 * Home keeps using the profile location (or none); the location picker offers it again.
 */
function useAutoDetectLocationOnce(storedLocationId: string | null, setLocationId: (id: string) => void) {
  const offered = useBrowseLocationStore((s) => s.autoDetectOffered);
  const setOffered = useBrowseLocationStore((s) => s.setAutoDetectOffered);
  const [hydrated, setHydrated] = useState(() => useBrowseLocationStore.persist.hasHydrated());
  const { detect } = useDetectLocation();

  useEffect(() => useBrowseLocationStore.persist.onFinishHydration(() => setHydrated(true)), []);

  useEffect(() => {
    if (!hydrated || offered || storedLocationId) return;
    setOffered();
    void detect().then((found) => {
      if (found) setLocationId(found.id);
    });
  }, [hydrated, offered, storedLocationId, setOffered, detect, setLocationId]);
}

export default function HomeScreen() {
  const { session } = useAuth();
  const profile = useMyProfile();
  const qc = useQueryClient();
  const { startNew } = useStartSelling();
  const [refreshing, setRefreshing] = useState(false);

  const storedLocationId = useBrowseLocationStore((s) => s.locationId);
  const setLocationId = useBrowseLocationStore((s) => s.setLocationId);
  const locationId = storedLocationId ?? profile.data?.location_id ?? null;
  const location = useLocation(locationId);
  useAutoDetectLocationOnce(storedLocationId, setLocationId);

  const recent = useFeed('recent');
  const featured = useFeed('featured');
  const brandNew = useFeed('brand_new');
  const preOwned = useFeed('pre_owned');
  const nearby = useNearby(locationId, location.data?.province);
  const recommended = useRecommended();
  const unreadNotifications = useUnreadCounts().data?.notifications ?? 0;

  // "Recently listed" shows the newest gear near the shopper (same city, then province) when there
  // is any, and the newest across the country otherwise. Brand new / Pre-owned below cover the rest.
  const nearYou = !!locationId && (nearby.data?.length ?? 0) > 0;
  const latest = nearYou ? nearby : recent;
  const latestPending = recent.isPending || (!!locationId && nearby.isPending);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['public', 'listings'] }),
      qc.invalidateQueries({ queryKey: ['public', 'categories'] }),
      qc.invalidateQueries({ queryKey: ['me', 'recommended'] }),
    ]);
    setRefreshing(false);
  }, [qc]);

  const browseAll = useCallback(() => router.navigate('/explore'), []);
  const browseCategory = useCallback(
    (categoryId: string) => router.navigate({ pathname: '/explore', params: { categoryId } }),
    [],
  );

  return (
    <Screen
      scroll
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      contentClassName="gap-8 px-0 pb-8"
    >
      <View className="gap-4 px-4">
        <HomeHeader
          locationId={locationId}
          onLocationChange={setLocationId}
          showNotifications={!!session}
          unreadNotifications={unreadNotifications}
        />
        <MarketplaceSearch />
        <SuspendedNotice />
        <SellerPromoCard onSell={startNew} />
      </View>

      <CategoryList onSelect={browseCategory} />

      <RecentlyListedSection
        data={latest.data}
        isPending={latestPending}
        isError={latest.isError}
        onRetry={() => void latest.refetch()}
        nearYou={nearYou}
        onViewAll={browseAll}
      />

      <ListingRail
        title="Featured"
        subtitle="Picked by the Pickle Hub team"
        data={featured.data}
        isPending={featured.isPending}
        inset={16}
      />
      {session ? (
        <ListingRail
          title="Recommended for you"
          subtitle="Based on items you saved"
          data={recommended.data}
          isPending={recommended.isPending}
          inset={16}
        />
      ) : null}
      <ListingRail
        title="Brand new"
        data={brandNew.data}
        isPending={brandNew.isPending}
        onSeeAll={browseAll}
        inset={16}
      />
      <ListingRail
        title="Pre-owned"
        data={preOwned.data}
        isPending={preOwned.isPending}
        onSeeAll={browseAll}
        inset={16}
      />
    </Screen>
  );
}
