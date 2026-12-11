import { useState } from 'react';
import { Alert, Pressable, Share, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { CONDITION_LABELS, DELIVERY_OPTION_LABELS, formatPHP, formatRelativeTime } from '@picklehub/shared';
import { Avatar, Button, Card, EmptyState, ErrorState, Icon, Screen, Skeleton, Text } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { useRequireActive } from '@/features/auth/useRequireActive';
import { useRequireAuth } from '@/features/auth/useRequireAuth';
import { FavoriteButton } from '@/features/favorites/FavoriteButton';
import { ImageGallery } from '@/features/listings/components/ImageGallery';
import { ConditionBadge, StatusBadge } from '@/features/listings/components/ListingBadges';
import { ListingRail } from '@/features/listings/components/ListingRail';
import { SpecList } from '@/features/listings/components/SpecList';
import {
  useCategoryAttributes,
  useDeleteDraft,
  useListing,
  usePublishListing,
  useSetListingStatus,
  useSimilar,
} from '@/features/listings/hooks';
import type { ListingDetail, ListingStatus } from '@/features/listings/types';
import { useOpenChat } from '@/features/messaging/hooks';
import { ReportSheet } from '@/features/moderation/components/ReportSheet';
import { OfferSheet } from '@/features/offers/components/OfferSheet';
import { useMakeOffer, usePendingOfferCount } from '@/features/offers/hooks';
import { useStartSelling } from '@/features/sell/useStartSelling';
import { toUserMessage } from '@/lib/errors';
import { ratingSummary } from '@/features/reviews/components/StarRating';
import { avatarUrl } from '@/lib/storage';

function OwnerActions({ listing }: { listing: ListingDetail }) {
  const { edit } = useStartSelling();
  const setStatus = useSetListingStatus();
  const publish = usePublishListing();
  const deleteDraft = useDeleteDraft();
  const requireActive = useRequireActive();
  const busy = setStatus.isPending || publish.isPending || deleteDraft.isPending;
  const pendingOffers = usePendingOfferCount(listing.id, listing.status === 'active');

  const change = (status: ListingStatus, title: string, message: string) =>
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Confirm',
        onPress: () =>
          setStatus.mutate(
            { id: listing.id, status },
            { onError: (e) => Alert.alert('Could not update listing', toUserMessage(e)) },
          ),
      },
    ]);

  const s = listing.status;
  return (
    <Card className="gap-3">
      <View className="flex-row items-center justify-between">
        <Text variant="heading">Manage listing</Text>
        <StatusBadge status={s} />
      </View>
      {pendingOffers.data ? (
        <Button
          title={`${pendingOffers.data} pending offer${pendingOffers.data === 1 ? '' : 's'}`}
          icon="pricetags-outline"
          variant="accent"
          onPress={() => router.push({ pathname: '/offers', params: { side: 'seller' } })}
        />
      ) : null}
      {s === 'reserved' ? (
        <Text variant="caption" tone="muted">
          If this was reserved through an accepted offer, manage it from My deals.
        </Text>
      ) : null}
      {s === 'removed' ? (
        <Text tone="muted">
          This listing was removed by an administrator{listing.removed_reason ? `: ${listing.removed_reason}` : '.'}
        </Text>
      ) : null}
      {s === 'draft' || s === 'active' || s === 'archived' ? (
        <Button
          title="Edit listing"
          variant="secondary"
          icon="create-outline"
          disabled={busy}
          onPress={() => edit(listing)}
        />
      ) : null}
      {s === 'draft' ? (
        <Button
          title="Publish"
          icon="rocket-outline"
          loading={publish.isPending}
          disabled={busy}
          onPress={() =>
            requireActive('sell items', () =>
              publish.mutate(listing.id, { onError: (e) => Alert.alert('Could not publish', toUserMessage(e)) }),
            )
          }
        />
      ) : null}
      {s === 'active' ? (
        <>
          <Button
            title="Mark as reserved"
            variant="secondary"
            disabled={busy}
            onPress={() => change('reserved', 'Mark as reserved?', 'Buyers will see it is on hold.')}
          />
          <Button
            title="Mark as sold"
            disabled={busy}
            onPress={() => change('sold', 'Mark as sold?', 'This cannot be undone.')}
          />
          <Button
            title="Archive"
            variant="ghost"
            disabled={busy}
            onPress={() => change('archived', 'Archive listing?', 'It will be hidden until you relist it.')}
          />
        </>
      ) : null}
      {s === 'reserved' ? (
        <>
          <Button
            title="Mark as sold"
            disabled={busy}
            onPress={() => change('sold', 'Mark as sold?', 'This cannot be undone.')}
          />
          <Button
            title="Make available again"
            variant="secondary"
            disabled={busy}
            onPress={() => change('active', 'Make available?', 'Buyers can message you about it again.')}
          />
        </>
      ) : null}
      {s === 'archived' ? (
        <Button
          title="Relist"
          disabled={busy}
          onPress={() =>
            requireActive('sell items', () =>
              publish.mutate(listing.id, { onError: (e) => Alert.alert('Could not relist', toUserMessage(e)) }),
            )
          }
        />
      ) : null}
      {s === 'draft' ? (
        <Button
          title="Delete draft"
          variant="ghost"
          disabled={busy}
          onPress={() =>
            Alert.alert('Delete draft?', 'This cannot be undone.', [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'Delete',
                style: 'destructive',
                onPress: () =>
                  deleteDraft.mutate(listing, {
                    onSuccess: () => router.back(),
                    onError: (e) => Alert.alert('Could not delete', toUserMessage(e)),
                  }),
              },
            ])
          }
        />
      ) : null}
    </Card>
  );
}

function BuyerActions({ listing }: { listing: ListingDetail }) {
  const { open, isPending: opening } = useOpenChat();
  const requireActive = useRequireActive();
  const makeOffer = useMakeOffer();
  const [offerOpen, setOfferOpen] = useState(false);
  const available = listing.status === 'active';

  if (!['active', 'reserved'].includes(listing.status)) return null;
  return (
    <View className="gap-2">
      {listing.status === 'reserved' ? (
        <Text variant="caption" tone="muted">
          This item is reserved for another buyer. You can still message the seller in case the deal falls through.
        </Text>
      ) : null}
      <View className="flex-row gap-2">
        <Button
          title="Chat with seller"
          icon="chatbubble-outline"
          variant={available ? 'secondary' : 'primary'}
          className="flex-1"
          loading={opening}
          onPress={() => open(listing.id, (e) => Alert.alert('Could not open chat', toUserMessage(e)))}
        />
        {available ? (
          <Button
            title={listing.is_negotiable ? 'Make an offer' : 'Buy at this price'}
            icon="pricetag-outline"
            className="flex-1"
            onPress={() => requireActive('make offers', () => setOfferOpen(true))}
          />
        ) : null}
      </View>
      <OfferSheet
        visible={offerOpen}
        onClose={() => setOfferOpen(false)}
        mode={{
          kind: 'make',
          listingTitle: listing.title,
          price: listing.price_php,
          isNegotiable: listing.is_negotiable,
        }}
        onSubmit={async (amount) => {
          const offer = await makeOffer.mutateAsync({ listingId: listing.id, amount });
          setOfferOpen(false);
          router.push({ pathname: '/chat/[id]', params: { id: offer.conversation_id } });
        }}
      />
    </View>
  );
}

function DetailSkeleton() {
  return (
    <View className="gap-4">
      <Skeleton height={360} className="rounded-none" />
      <View className="gap-3 px-5">
        <Skeleton width="80%" height={24} />
        <Skeleton width="40%" height={24} />
        <Skeleton height={80} />
      </View>
    </View>
  );
}

export default function ListingDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { userId } = useAuth();
  const listing = useListing(id);
  const defs = useCategoryAttributes(listing.data?.category_id);
  const similar = useSimilar(listing.data);

  const l = listing.data;
  const isOwner = !!l && l.seller_id === userId;
  const requireAuth = useRequireAuth();
  const [reporting, setReporting] = useState(false);

  const share = () => {
    if (!l) return;
    void Share.share({ message: `${l.title} — ${formatPHP(l.price_php)} on Pickle Hub\npicklehub://listing/${l.id}` });
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: '',
          headerTransparent: false,
          headerRight: () =>
            l ? (
              <View className="flex-row items-center gap-1">
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Share listing"
                  hitSlop={8}
                  onPress={share}
                  className="h-10 w-10 items-center justify-center"
                >
                  <Icon name="share-outline" size={24} />
                </Pressable>
                <FavoriteButton listingId={l.id} sellerId={l.seller_id} variant="plain" />
                {!isOwner ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Report listing"
                    hitSlop={8}
                    onPress={() => requireAuth(() => setReporting(true))}
                    className="h-10 w-10 items-center justify-center"
                  >
                    <Icon name="flag-outline" size={22} />
                  </Pressable>
                ) : null}
              </View>
            ) : null,
        }}
      />
      {listing.isPending ? (
        <DetailSkeleton />
      ) : listing.isError ? (
        <ErrorState onRetry={() => void listing.refetch()} />
      ) : !l ? (
        <EmptyState
          icon="alert-circle-outline"
          title="Listing unavailable"
          message="It may have been removed or is no longer public."
          actionLabel="Back"
          onAction={() => router.back()}
        />
      ) : (
        <Screen scroll edges={['left', 'right', 'bottom']} contentClassName="gap-5 px-0">
          <ImageGallery images={l.images} title={l.title} />
          <View className="gap-5 px-5">
            <View className="gap-2">
              <View className="flex-row flex-wrap gap-2">
                <ConditionBadge condition={l.condition} />
                {l.status !== 'active' ? <StatusBadge status={l.status} /> : null}
              </View>
              <Text variant="title">{l.title}</Text>
              <Text variant="display" tone="primary">
                {formatPHP(l.price_php)}
              </Text>
              <Text variant="caption" tone="muted">
                {l.is_negotiable ? 'Open to offers · ' : 'Fixed price · '}
                {l.published_at ? `Listed ${formatRelativeTime(l.published_at)}` : 'Not yet published'}
                {l.location ? ` · ${l.location.name}` : ''}
              </Text>
            </View>

            {isOwner ? <OwnerActions listing={l} /> : <BuyerActions listing={l} />}

            <SpecList
              defs={defs.data ?? []}
              values={l.attributes as Record<string, unknown>}
              extra={[
                ['Category', l.category?.name ?? '—'],
                ['Condition', CONDITION_LABELS[l.condition]],
                ...((l.brand?.name ?? l.brand_other)
                  ? ([['Brand', l.brand?.name ?? l.brand_other ?? '']] as [string, string][])
                  : []),
                ...(l.model ? ([['Model', l.model]] as [string, string][]) : []),
                ['Location', l.location ? [l.location.name, l.location.province].filter(Boolean).join(', ') : '—'],
                [
                  'Handover',
                  l.delivery_options
                    .map((o) => DELIVERY_OPTION_LABELS[o as keyof typeof DELIVERY_OPTION_LABELS])
                    .join(', '),
                ],
              ]}
            />

            {l.description ? (
              <View className="gap-1.5">
                <Text variant="heading">Description</Text>
                <Text tone="muted">{l.description}</Text>
              </View>
            ) : null}

            {l.seller ? (
              <Pressable
                accessibilityRole="link"
                accessibilityLabel={`Seller ${l.seller.display_name}. View profile`}
                onPress={() => router.push({ pathname: '/user/[id]', params: { id: l.seller!.id } })}
                className="active:opacity-80"
              >
                <Card className="flex-row items-center gap-3">
                  <Avatar uri={avatarUrl(l.seller.avatar_path)} name={l.seller.display_name} size={48} />
                  <View className="flex-1">
                    <Text weight="semibold">{l.seller.display_name}</Text>
                    <Text variant="caption" tone="muted">
                      @{l.seller.username} · Joined{' '}
                      {new Date(l.seller.created_at).toLocaleDateString('en-PH', { month: 'short', year: 'numeric' })}
                    </Text>
                    <Text variant="caption" tone="muted">
                      {ratingSummary(l.seller.rating_avg, l.seller.rating_count)}
                    </Text>
                  </View>
                  <Icon name="chevron-forward" size={18} color="text-muted" />
                </Card>
              </Pressable>
            ) : null}

            {!isOwner ? (
              <Card variant="muted" className="flex-row gap-3">
                <Icon name="shield-checkmark-outline" color="primary" />
                <Text variant="caption" tone="muted" className="flex-1">
                  Inspect items before paying, meet in public places, and never share bank passwords, card details or
                  PINs. Pickle Hub doesn&apos;t process payments.
                </Text>
              </Card>
            ) : null}
          </View>

          <View className="pb-4">
            <ListingRail title="Similar items" data={similar.data} isPending={similar.isPending} />
          </View>
        </Screen>
      )}
      {l && !isOwner ? (
        <ReportSheet visible={reporting} onClose={() => setReporting(false)} target="listing" targetId={l.id} />
      ) : null}
    </>
  );
}
