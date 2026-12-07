import { memo } from 'react';
import { Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { CONDITION_LABELS, formatPHP } from '@picklehub/shared';
import { Icon, Text } from '@/components/ui';
import { FavoriteButton } from '@/features/favorites/FavoriteButton';
import { listingImageUrl } from '@/lib/storage';
import type { ListingCard } from '../types';
import { StatusBadge } from './ListingBadges';

interface ProductCardProps {
  listing: ListingCard;
  width?: number;
  /** Show the status badge even for active listings (e.g. in "My listings"). */
  showStatus?: boolean;
}

export const ProductCard = memo(function ProductCard({ listing, width, showStatus = false }: ProductCardProps) {
  const uri = listingImageUrl(listing.cover_path);
  const showBadge = showStatus || listing.status !== 'active';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${listing.title}, ${formatPHP(listing.price_php)}, ${CONDITION_LABELS[listing.condition]}, ${listing.location_name}`}
      onPress={() => router.push({ pathname: '/listing/[id]', params: { id: listing.id } })}
      style={width ? { width } : undefined}
      className="overflow-hidden rounded-lg border border-border bg-surface active:opacity-90"
    >
      <View className="aspect-square w-full bg-surface-muted">
        {uri ? (
          <Image
            source={{ uri }}
            style={{ flex: 1 }}
            contentFit="cover"
            cachePolicy="memory-disk"
            transition={150}
            recyclingKey={listing.id}
          />
        ) : (
          <View className="flex-1 items-center justify-center">
            <Icon name="image-outline" size={32} color="text-muted" />
          </View>
        )}
        <View className="absolute right-2 top-2">
          <FavoriteButton listingId={listing.id} sellerId={listing.seller_id} />
        </View>
        {showBadge ? (
          <View className="absolute left-2 top-2">
            <StatusBadge status={listing.status} />
          </View>
        ) : null}
      </View>
      <View className="gap-1 p-2.5">
        <Text variant="label" numberOfLines={2} className="min-h-10">
          {listing.title}
        </Text>
        <Text variant="body" weight="bold" tone="primary">
          {formatPHP(listing.price_php)}
        </Text>
        <Text variant="caption" tone="muted" numberOfLines={1}>
          {CONDITION_LABELS[listing.condition]}
        </Text>
        <View className="flex-row items-center gap-1">
          <Icon name="location-outline" size={12} color="text-muted" />
          <Text variant="caption" tone="muted" numberOfLines={1} className="flex-1">
            {listing.location_name}
          </Text>
        </View>
      </View>
    </Pressable>
  );
});

export function ProductCardSkeleton() {
  return (
    <View className="overflow-hidden rounded-lg border border-border bg-surface">
      <View className="aspect-square w-full bg-surface-muted" />
      <View className="gap-2 p-2.5">
        <View className="h-3.5 w-11/12 rounded bg-surface-muted" />
        <View className="h-4 w-1/2 rounded bg-surface-muted" />
        <View className="h-3 w-2/3 rounded bg-surface-muted" />
      </View>
    </View>
  );
}
