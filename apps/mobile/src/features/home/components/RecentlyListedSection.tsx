import { Pressable, View } from 'react-native';
import { Icon, PickleballIcon, Text } from '@/components/ui';
import { ProductCard, ProductCardSkeleton } from '@/features/listings/components/ProductCard';
import type { ListingCard } from '@/features/listings/types';

/** Three rows keeps Home scannable; the full feed lives on Explore. */
const MAX_ITEMS = 6;

interface RecentlyListedSectionProps {
  data: ListingCard[] | undefined;
  isPending: boolean;
  isError: boolean;
  onRetry: () => void;
  /** True when the listings come from the shopper's city/province rather than the whole country. */
  nearYou: boolean;
  onViewAll: () => void;
}

function pairs<T>(items: T[]): [T, T | undefined][] {
  const rows: [T, T | undefined][] = [];
  items.forEach((item, i) => {
    if (i % 2 === 0) rows.push([item, items[i + 1]]);
  });
  return rows;
}

/** "Recently listed": a two-column grid of the newest listings, nearby ones first when a location is set. */
export function RecentlyListedSection({
  data,
  isPending,
  isError,
  onRetry,
  nearYou,
  onViewAll,
}: RecentlyListedSectionProps) {
  const items = (data ?? []).slice(0, MAX_ITEMS);

  return (
    <View className="gap-3 px-4">
      <View className="flex-row items-center justify-between gap-3">
        <Text variant="section" accessibilityRole="header">
          Recently listed
        </Text>
        {nearYou ? (
          <View className="flex-row items-center gap-1" accessibilityLabel="Showing listings near you">
            <Icon name="location-outline" size={18} color="primary" />
            <Text tone="muted">Near you</Text>
          </View>
        ) : items.length > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="View all listings"
            hitSlop={12}
            onPress={onViewAll}
            className="flex-row items-center gap-0.5 active:opacity-70"
          >
            <Text variant="label" tone="primary">
              View all
            </Text>
            <Icon name="chevron-forward" size={16} color="primary" />
          </Pressable>
        ) : null}
      </View>

      {isPending ? (
        <View className="gap-3">
          {[0, 1].map((row) => (
            <View key={row} className="flex-row gap-3">
              <View className="flex-1">
                <ProductCardSkeleton />
              </View>
              <View className="flex-1">
                <ProductCardSkeleton />
              </View>
            </View>
          ))}
        </View>
      ) : isError && items.length === 0 ? (
        <View className="items-center gap-2 rounded-md border border-border bg-surface px-4 py-6">
          <Icon name="cloud-offline-outline" size={28} color="text-muted" />
          <Text weight="semibold">Couldn’t load listings</Text>
          <Pressable accessibilityRole="button" hitSlop={8} onPress={onRetry} className="active:opacity-70">
            <Text variant="label" tone="primary">
              Try again
            </Text>
          </Pressable>
        </View>
      ) : items.length === 0 ? (
        <View className="items-center gap-2 rounded-md border border-border bg-surface px-4 py-6">
          <PickleballIcon size={32} color="primary" />
          <Text variant="heading">No listings yet</Text>
          <Text tone="muted" className="text-center">
            Be the first to sell your pickleball gear on Pickle Hub.
          </Text>
        </View>
      ) : (
        <View className="gap-3">
          {pairs(items).map(([left, right]) => (
            <View key={left.id} className="flex-row gap-3">
              <View className="flex-1">
                <ProductCard listing={left} />
              </View>
              <View className="flex-1">{right ? <ProductCard listing={right} /> : null}</View>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}
