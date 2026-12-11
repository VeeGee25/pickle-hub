import { memo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, View } from 'react-native';
import { router } from 'expo-router';
import { formatRelativeTime } from '@picklehub/shared';
import { Avatar, EmptyState, ErrorState, Icon, Screen, Skeleton, Text, renderBouncyScroll } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { useConversations } from '@/features/messaging/hooks';
import type { ConversationSummary } from '@/features/messaging/types';
import { cn } from '@/lib/cn';
import { ListingThumbnail } from '@/features/listings/components/ListingThumbnail';
import { avatarUrl } from '@/lib/storage';

const ConversationRow = memo(function ConversationRow({ item, myId }: { item: ConversationSummary; myId: string }) {
  const unread = item.unread_count > 0;
  const fromMe = item.last_message_sender_id === myId;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Chat with ${item.other_display_name} about ${item.listing_title ?? 'a removed listing'}${
        unread ? `, ${item.unread_count} unread` : ''
      }`}
      onPress={() => router.push({ pathname: '/chat/[id]', params: { id: item.id } })}
      className="flex-row items-center gap-3 px-5 py-3 active:bg-surface-muted"
    >
      <View>
        <Avatar uri={avatarUrl(item.other_avatar_path)} name={item.other_display_name} size={52} />
        {item.listing_cover_path ? (
          <ListingThumbnail
            path={item.listing_cover_path}
            style={{ width: 24, height: 24, position: 'absolute', right: -2, bottom: -2, borderRadius: 6 }}
          />
        ) : null}
      </View>
      <View className="flex-1 gap-0.5">
        <View className="flex-row items-center gap-2">
          <Text weight={unread ? 'bold' : 'semibold'} numberOfLines={1} className="flex-1">
            {item.other_display_name}
          </Text>
          <Text variant="caption" tone="muted">
            {formatRelativeTime(item.last_message_at)}
          </Text>
        </View>
        <Text variant="caption" tone="muted" numberOfLines={1}>
          {item.listing_title ?? 'Listing no longer available'}
        </Text>
        <View className="flex-row items-center gap-2">
          <Text
            variant="label"
            weight={unread ? 'semibold' : 'regular'}
            tone={unread ? 'default' : 'muted'}
            numberOfLines={1}
            className="flex-1"
          >
            {fromMe ? 'You: ' : ''}
            {item.last_message_preview}
          </Text>
          {unread ? (
            <View className={cn('min-w-5 items-center rounded-full bg-primary px-1.5')}>
              <Text variant="caption" weight="bold" tone="inverse">
                {item.unread_count > 99 ? '99+' : item.unread_count}
              </Text>
            </View>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
});

export default function InboxScreen() {
  const { userId } = useAuth();
  const conversations = useConversations();
  const [refreshing, setRefreshing] = useState(false);

  const refresh = async () => {
    setRefreshing(true);
    await conversations.refetch();
    setRefreshing(false);
  };

  return (
    <Screen contentClassName="pt-2">
      <View className="flex-row items-center justify-between px-5 pb-2">
        <Text variant="title">Inbox</Text>
        <View className="flex-row gap-1">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="My offers"
            hitSlop={8}
            onPress={() => router.push('/offers')}
            className="h-10 w-10 items-center justify-center"
          >
            <Icon name="pricetags-outline" size={24} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="My deals"
            hitSlop={8}
            onPress={() => router.push('/transactions')}
            className="h-10 w-10 items-center justify-center"
          >
            <Icon name="receipt-outline" size={24} />
          </Pressable>
        </View>
      </View>

      {conversations.isPending ? (
        <View className="gap-4 px-5 pt-2">
          {Array.from({ length: 6 }, (_, i) => (
            <View key={i} className="flex-row items-center gap-3">
              <Skeleton width={52} height={52} className="rounded-full" />
              <View className="flex-1 gap-2">
                <Skeleton width="50%" height={14} />
                <Skeleton width="80%" height={12} />
              </View>
            </View>
          ))}
        </View>
      ) : conversations.isError ? (
        <ErrorState onRetry={() => void conversations.refetch()} />
      ) : (
        <FlatList
          renderScrollComponent={renderBouncyScroll}
          data={conversations.data}
          keyExtractor={(c) => c.id}
          renderItem={({ item }) => <ConversationRow item={item} myId={userId ?? ''} />}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />}
          ItemSeparatorComponent={() => <View className="ml-[84px] h-px bg-border" />}
          contentContainerClassName="pb-6 grow"
          ListEmptyComponent={
            <EmptyState
              icon="chatbubbles-outline"
              title="No conversations yet"
              message="When you message a seller or someone messages you about your listing, it shows up here."
              actionLabel="Browse listings"
              onAction={() => router.navigate('/explore')}
            />
          }
        />
      )}
    </Screen>
  );
}
