import { memo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { formatPHP, formatRelativeTime, OFFER_STATUS_LABELS } from '@picklehub/shared';
import { Badge, Chip, EmptyState, ErrorState, Screen, Skeleton, Text, renderBouncyScroll } from '@/components/ui';
import type { OfferWithListing } from '@/features/offers/api';
import { useMyOffers } from '@/features/offers/hooks';

const tone = {
  pending: 'warning',
  accepted: 'success',
  declined: 'danger',
  countered: 'neutral',
  withdrawn: 'neutral',
  expired: 'neutral',
  cancelled: 'neutral',
} as const;

const OfferRow = memo(function OfferRow({ offer, side }: { offer: OfferWithListing; side: 'buyer' | 'seller' }) {
  const other = side === 'buyer' ? offer.seller : offer.buyer;
  const expired = offer.status === 'pending' && new Date(offer.expires_at) <= new Date();
  const status = expired ? 'expired' : offer.status;
  const byMe = offer.made_by === side;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/chat/[id]', params: { id: offer.conversation_id } })}
      className="gap-1 px-5 py-3 active:bg-surface-muted"
    >
      <View className="flex-row items-center gap-2">
        <Text weight="semibold" numberOfLines={1} className="flex-1">
          {offer.listing?.title ?? 'Listing no longer available'}
        </Text>
        <Badge label={OFFER_STATUS_LABELS[status]} tone={tone[status]} />
      </View>
      <Text variant="heading" tone="primary">
        {formatPHP(offer.amount_php)}
        {offer.listing ? (
          <Text variant="label" tone="muted">
            {'  '}listed {formatPHP(offer.listing.price_php)}
          </Text>
        ) : null}
      </Text>
      <Text variant="caption" tone="muted">
        {offer.parent_offer_id ? 'Counteroffer' : 'Offer'} {byMe ? 'from you' : `from ${other?.display_name ?? 'them'}`}{' '}
        · {formatRelativeTime(offer.created_at)}
      </Text>
    </Pressable>
  );
});

export default function OffersScreen() {
  const params = useLocalSearchParams<{ side?: string }>();
  const [side, setSide] = useState<'buyer' | 'seller'>(params.side === 'seller' ? 'seller' : 'buyer');
  const offers = useMyOffers(side);
  const [refreshing, setRefreshing] = useState(false);

  return (
    <Screen edges={['left', 'right', 'bottom']}>
      <View className="flex-row gap-2 px-5 py-3">
        <Chip label="Offers I made" selected={side === 'buyer'} onPress={() => setSide('buyer')} />
        <Chip label="Offers I received" selected={side === 'seller'} onPress={() => setSide('seller')} />
      </View>
      {offers.isPending ? (
        <View className="gap-4 px-5">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} height={64} />
          ))}
        </View>
      ) : offers.isError ? (
        <ErrorState onRetry={() => void offers.refetch()} />
      ) : (
        <FlatList
          renderScrollComponent={renderBouncyScroll}
          data={offers.data}
          keyExtractor={(o) => o.id}
          renderItem={({ item }) => <OfferRow offer={item} side={side} />}
          ItemSeparatorComponent={() => <View className="mx-5 h-px bg-border" />}
          contentContainerClassName="grow pb-6"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={async () => {
                setRefreshing(true);
                await offers.refetch();
                setRefreshing(false);
              }}
            />
          }
          ListEmptyComponent={
            <EmptyState
              icon="pricetags-outline"
              title={side === 'buyer' ? 'No offers yet' : 'No offers received yet'}
              message={
                side === 'buyer'
                  ? 'Open a listing and tap “Make an offer” to start negotiating.'
                  : 'Offers on your listings appear here and in your chats.'
              }
            />
          }
        />
      )}
    </Screen>
  );
}
