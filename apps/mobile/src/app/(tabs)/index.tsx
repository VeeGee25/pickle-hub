import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, View } from 'react-native';
import { router } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { Button, Card, Icon, Screen, Text } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { CategoryGrid } from '@/features/catalog/CategoryGrid';
import { ListingRail } from '@/features/listings/components/ListingRail';
import { useFeed, useNearby, useRecommended } from '@/features/listings/hooks';
import { useUnreadCounts } from '@/features/messaging/hooks';
import { LocationPicker } from '@/features/profile/components/LocationPicker';
import { useLocation, useMyProfile } from '@/features/profile/hooks';
import { useStartSelling } from '@/features/sell/useStartSelling';
import { SuspendedNotice } from '@/features/profile/components/SuspendedNotice';
import { useBrowseLocationStore } from '@/stores/browseLocationStore';

function greeting(date = new Date()): string {
  const h = date.getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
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

  const recent = useFeed('recent');
  const featured = useFeed('featured');
  const brandNew = useFeed('brand_new');
  const preOwned = useFeed('pre_owned');
  const nearby = useNearby(locationId, location.data?.province);
  const recommended = useRecommended();
  const unreadNotifications = useUnreadCounts().data?.notifications ?? 0;

  const firstName = profile.data?.display_name?.split(' ')[0];

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['public', 'listings'] }),
      qc.invalidateQueries({ queryKey: ['me', 'recommended'] }),
    ]);
    setRefreshing(false);
  }, [qc]);

  const nothingListed = recent.isSuccess && recent.data.length === 0;

  return (
    <Screen
      scroll
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      contentClassName="gap-7 px-0 pt-2"
    >
      <View className="gap-4 px-5">
        <View className="gap-1">
          <View className="flex-row items-center justify-between">
            <Text tone="muted">
              {greeting()}
              {firstName ? `, ${firstName}` : ''} 👋
            </Text>
            {session ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  unreadNotifications ? `Notifications, ${unreadNotifications} unread` : 'Notifications'
                }
                hitSlop={8}
                onPress={() => router.push('/notifications')}
                className="h-10 w-10 items-center justify-center"
              >
                <Icon name="notifications-outline" size={24} />
                {unreadNotifications ? (
                  <View className="absolute right-1 top-1 min-w-4 items-center rounded-full bg-danger px-1">
                    <Text variant="caption" weight="bold" tone="inverse" style={{ fontSize: 10 }}>
                      {unreadNotifications > 9 ? '9+' : unreadNotifications}
                    </Text>
                  </View>
                ) : null}
              </Pressable>
            ) : null}
          </View>
          <Text variant="title">Find your next game-changer</Text>
          <LocationPicker variant="chip" value={locationId} onChange={setLocationId} />
        </View>

        <Pressable
          accessibilityRole="search"
          accessibilityLabel="Search pickleball gear"
          onPress={() => router.navigate('/explore')}
          className="h-12 flex-row items-center gap-2 rounded-lg border border-border bg-surface px-3 active:opacity-80"
        >
          <Icon name="search" size={20} color="text-muted" />
          <Text tone="muted">Search paddles, shoes, bags…</Text>
        </Pressable>

        <SuspendedNotice />

        {/* Static promotional content (not data). */}
        <Card variant="primary" className="gap-3">
          <Text variant="heading" tone="inverse">
            Got gear collecting dust?
          </Text>
          <Text tone="inverse" className="opacity-90">
            List it in minutes and sell to players near you.
          </Text>
          <Button title="Start selling" variant="accent" size="sm" fullWidth={false} onPress={startNew} />
        </Card>
      </View>

      <View className="gap-3 px-5">
        <Text variant="heading">Shop by category</Text>
        <CategoryGrid onSelect={(categoryId) => router.navigate({ pathname: '/explore', params: { categoryId } })} />
      </View>

      <ListingRail
        title="Recently listed"
        data={recent.data}
        isPending={recent.isPending}
        onSeeAll={() => router.navigate('/explore')}
      />
      <ListingRail
        title="Featured"
        subtitle="Picked by the Pickle Hub team"
        data={featured.data}
        isPending={featured.isPending}
      />
      {locationId ? (
        <ListingRail
          title="Near you"
          subtitle={
            location.data
              ? `${location.data.name}${location.data.province ? ` and ${location.data.province}` : ''}`
              : undefined
          }
          data={nearby.data}
          isPending={nearby.isPending}
        />
      ) : null}
      {session ? (
        <ListingRail
          title="Recommended for you"
          subtitle="Based on items you saved"
          data={recommended.data}
          isPending={recommended.isPending}
        />
      ) : null}
      <ListingRail title="Brand new" data={brandNew.data} isPending={brandNew.isPending} />
      <ListingRail title="Pre-owned" data={preOwned.data} isPending={preOwned.isPending} />

      {nothingListed ? (
        <Card className="mx-5 items-center gap-2 py-6">
          <Icon name="tennisball-outline" size={32} color="primary" />
          <Text variant="heading">No listings yet</Text>
          <Text tone="muted" className="text-center">
            Be the first to sell your pickleball gear on Pickle Hub.
          </Text>
        </Card>
      ) : null}
    </Screen>
  );
}
