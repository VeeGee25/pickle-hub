import { useState } from 'react';
import { Alert, FlatList, Pressable, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import {
  Avatar,
  Button,
  Card,
  Chip,
  EmptyState,
  ErrorState,
  Icon,
  MenuSheet,
  Skeleton,
  Text,
  type MenuAction,
  renderBouncyScroll,
} from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { useRequireActive } from '@/features/auth/useRequireActive';
import { useRequireAuth } from '@/features/auth/useRequireAuth';
import { ProductGrid } from '@/features/listings/components/ProductGrid';
import { ReportSheet } from '@/features/moderation/components/ReportSheet';
import { useBlockStatus, useSetBlocked } from '@/features/moderation/hooks';
import type { PublicProfile } from '@/features/profile/api';
import { usePublicProfile, useUserListings } from '@/features/profile/hooks';
import type { Review } from '@/features/reviews/api';
import { ReviewCard } from '@/features/reviews/components/ReviewCard';
import { ratingSummary } from '@/features/reviews/components/StarRating';
import { useUserReviews } from '@/features/reviews/hooks';
import { toUserMessage } from '@/lib/errors';
import { avatarUrl } from '@/lib/storage';

type Tab = 'listings' | 'reviews';

function ProfileHeader({
  profile,
  isMe,
  tab,
  setTab,
  counts,
  blockedByMe,
}: {
  profile: PublicProfile;
  isMe: boolean;
  tab: Tab;
  setTab: (t: Tab) => void;
  counts: { listings?: number; reviews?: number };
  blockedByMe: boolean;
}) {
  const joined = new Date(profile.created_at).toLocaleDateString('en-PH', { month: 'long', year: 'numeric' });
  const place = profile.location ? [profile.location.name, profile.location.province].filter(Boolean).join(', ') : null;
  const unavailable = profile.status !== 'active';
  const requireActive = useRequireActive();

  return (
    <View className="gap-4 px-4 pb-4 pt-2">
      <View className="items-center gap-2">
        <Avatar uri={avatarUrl(profile.avatar_path)} name={profile.display_name} size={88} />
        <Text variant="title" className="text-center">
          {profile.display_name ?? 'Pickle Hub user'}
        </Text>
        {profile.username ? <Text tone="muted">@{profile.username}</Text> : null}
        <Text variant="label" tone="muted" className="text-center">
          {place ? `${place} · ` : ''}Joined {joined}
        </Text>
        <Text variant="label">{ratingSummary(profile.rating_avg, profile.rating_count)}</Text>
      </View>

      {profile.bio ? <Text className="text-center">{profile.bio}</Text> : null}

      {unavailable ? (
        <Card variant="muted" className="flex-row gap-3">
          <Icon name="information-circle-outline" color="text-muted" />
          <Text variant="label" tone="muted" className="flex-1">
            {profile.status === 'deleted'
              ? 'This account was deleted.'
              : "This account isn't active right now, so its listings are hidden."}
          </Text>
        </Card>
      ) : null}
      {blockedByMe ? (
        <Card variant="warning" className="flex-row gap-3">
          <Icon name="ban-outline" color="warning" />
          <Text variant="label" className="flex-1">
            You blocked this user. They can&apos;t message you or make offers on your listings.
          </Text>
        </Card>
      ) : null}

      {isMe ? (
        <Button
          title="Edit profile"
          icon="create-outline"
          variant="secondary"
          onPress={() => requireActive('edit your profile', () => router.push('/edit-profile'))}
        />
      ) : null}

      <View className="flex-row gap-2">
        <Chip
          label={`Listings${counts.listings !== undefined ? ` (${counts.listings})` : ''}`}
          selected={tab === 'listings'}
          onPress={() => setTab('listings')}
        />
        <Chip
          label={`Reviews${counts.reviews !== undefined ? ` (${counts.reviews})` : ''}`}
          selected={tab === 'reviews'}
          onPress={() => setTab('reviews')}
        />
      </View>
    </View>
  );
}

export default function UserProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { userId } = useAuth();
  const isMe = userId === id;
  const requireAuth = useRequireAuth();
  const profile = usePublicProfile(id);
  const listings = useUserListings(id);
  const reviews = useUserReviews(id);
  const block = useBlockStatus(isMe ? undefined : id);
  const setBlocked = useSetBlocked();
  const [tab, setTab] = useState<Tab>('listings');
  const [menuOpen, setMenuOpen] = useState(false);
  const [report, setReport] = useState<{ target: 'user' | 'review'; id: string } | null>(null);

  const blockedByMe = block.data?.blockedByMe ?? false;
  const p = profile.data;

  const toggleBlock = () => {
    if (!p) return;
    const name = p.display_name ?? 'this user';
    if (blockedByMe) {
      setBlocked.mutate(
        { userId: p.id, block: false },
        { onError: (e) => Alert.alert('Could not unblock', toUserMessage(e)) },
      );
      return;
    }
    Alert.alert(
      `Block ${name}?`,
      "They won't be able to message you or make offers on your listings, and any open offers between you are cancelled. They aren't told that you blocked them.",
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Block',
          style: 'destructive',
          onPress: () =>
            setBlocked.mutate(
              { userId: p.id, block: true },
              { onError: (e) => Alert.alert('Could not block', toUserMessage(e)) },
            ),
        },
      ],
    );
  };

  const actions: MenuAction[] = [
    {
      label: 'Report user',
      icon: 'flag-outline',
      onPress: () => requireAuth(() => setReport({ target: 'user', id: id! })),
    },
    {
      label: blockedByMe ? 'Unblock user' : 'Block user',
      icon: 'ban-outline',
      destructive: !blockedByMe,
      onPress: () => requireAuth(toggleBlock),
    },
  ];

  const onReportReview = !userId ? undefined : (r: Review) => setReport({ target: 'review', id: r.id });

  const header = p ? (
    <ProfileHeader
      profile={p}
      isMe={isMe}
      tab={tab}
      setTab={setTab}
      counts={{ listings: listings.data?.length, reviews: reviews.data?.length }}
      blockedByMe={blockedByMe}
    />
  ) : undefined;

  return (
    <>
      <Stack.Screen
        options={{
          title: '',
          headerRight: () =>
            p && !isMe && p.status !== 'deleted' ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="More options"
                hitSlop={8}
                onPress={() => setMenuOpen(true)}
                className="h-10 w-10 items-center justify-center"
              >
                <Icon name="ellipsis-horizontal" size={24} />
              </Pressable>
            ) : null,
        }}
      />
      <View className="flex-1 bg-background">
        {profile.isPending ? (
          <View className="items-center gap-3 p-6">
            <Skeleton width={88} height={88} className="rounded-full" />
            <Skeleton width="50%" height={24} />
            <Skeleton width="30%" height={16} />
          </View>
        ) : profile.isError ? (
          <ErrorState onRetry={() => void profile.refetch()} />
        ) : !p ? (
          <EmptyState
            icon="person-outline"
            title="User not found"
            actionLabel="Go back"
            onAction={() => router.back()}
          />
        ) : tab === 'listings' ? (
          <ProductGrid
            header={header}
            data={listings.data ?? []}
            isPending={listings.isPending}
            isError={listings.isError}
            onRetry={() => void listings.refetch()}
            onRefresh={() => void Promise.all([profile.refetch(), listings.refetch(), reviews.refetch()])}
            refreshing={listings.isRefetching}
            showStatus
            empty={{ icon: 'pricetags-outline', title: 'No listings', message: 'Nothing for sale here right now.' }}
          />
        ) : (
          <FlatList
            renderScrollComponent={renderBouncyScroll}
            data={reviews.data ?? []}
            keyExtractor={(r) => r.id}
            ListHeaderComponent={header}
            renderItem={({ item }) => (
              <View className="px-4">
                <ReviewCard review={item} onReport={item.reviewer_id === userId ? undefined : onReportReview} />
              </View>
            )}
            ItemSeparatorComponent={() => <View className="mx-4 h-px bg-border" />}
            contentContainerClassName="pb-8"
            ListEmptyComponent={
              reviews.isPending ? (
                <View className="gap-3 px-4">
                  <Skeleton height={72} />
                  <Skeleton height={72} />
                </View>
              ) : reviews.isError ? (
                <ErrorState onRetry={() => void reviews.refetch()} />
              ) : (
                <EmptyState
                  icon="star-outline"
                  title="No reviews yet"
                  message="Reviews appear after completed deals on Pickle Hub."
                />
              )
            }
          />
        )}
      </View>

      <MenuSheet visible={menuOpen} onClose={() => setMenuOpen(false)} actions={actions} />
      {report ? (
        <ReportSheet visible onClose={() => setReport(null)} target={report.target} targetId={report.id} />
      ) : null}
    </>
  );
}
