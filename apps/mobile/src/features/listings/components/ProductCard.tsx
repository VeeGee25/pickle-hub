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

/** Photo is slightly wider than tall, matching the marketplace grid. */
const IMAGE_ASPECT = 1.12;

export const ProductCard = memo(function ProductCard({ listing, width, showStatus = false }: ProductCardProps) {
  const uri = listingImageUrl(listing.cover_path);
  const showStatusBadge = showStatus || listing.status !== 'active';
  const condition = CONDITION_LABELS[listing.condition];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${listing.title}, ${formatPHP(listing.price_php)}, ${condition}, ${listing.location_name}`}
      onPress={() => router.push({ pathname: '/listing/[id]', params: { id: listing.id } })}
      style={width ? { width } : undefined}
      className="overflow-hidden rounded-md border border-border bg-surface active:opacity-90"
    >
      <View className="w-full bg-surface-muted" style={{ aspectRatio: IMAGE_ASPECT }}>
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
        {showStatusBadge ? (
          <View className="absolute left-2 top-2">
            <StatusBadge status={listing.status} />
          </View>
        ) : null}
        <View className="absolute bottom-2 left-2 max-w-[80%] rounded-full border border-border bg-background/85 px-2.5 py-1">
          <Text variant="caption" weight="medium" numberOfLines={1}>
            {condition}
          </Text>
        </View>
      </View>
      <View className="gap-1 px-3 pb-3 pt-2.5">
        <Text weight="semibold" numberOfLines={1}>
          {listing.title}
        </Text>
        <Text variant="heading" weight="bold" tone="primary" numberOfLines={1}>
          {formatPHP(listing.price_php)}
        </Text>
        <View className="flex-row items-center gap-1">
          <Icon name="location-outline" size={14} color="text-muted" />
          <Text variant="label" weight="regular" tone="muted" numberOfLines={1} className="flex-1">
            {listing.location_name}
          </Text>
        </View>
      </View>
    </Pressable>
  );
});

export function ProductCardSkeleton() {
  return (
    <View className="overflow-hidden rounded-md border border-border bg-surface">
      <View className="w-full bg-surface-muted" style={{ aspectRatio: IMAGE_ASPECT }} />
      <View className="gap-2 px-3 pb-3 pt-2.5">
        <View className="h-4 w-11/12 rounded bg-surface-muted" />
        <View className="h-5 w-1/2 rounded bg-surface-muted" />
        <View className="h-3.5 w-2/3 rounded bg-surface-muted" />
      </View>
    </View>
  );
}
