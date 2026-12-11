import { useState } from 'react';
import { FlatList, Pressable, RefreshControl, View } from 'react-native';
import { router, Stack } from 'expo-router';
import { formatRelativeTime } from '@picklehub/shared';
import {
  EmptyState,
  ErrorState,
  Icon,
  Screen,
  Skeleton,
  Text,
  type IconName,
  renderBouncyScroll,
} from '@/components/ui';
import type { AppNotification } from '@/features/notifications/api';
import { useMarkNotificationsRead, useNotifications } from '@/features/notifications/hooks';
import { cn } from '@/lib/cn';

const categoryIcon: Record<AppNotification['category'], IconName> = {
  messages: 'chatbubble-outline',
  offers: 'pricetag-outline',
  transactions: 'receipt-outline',
  reviews: 'star-outline',
  system: 'information-circle-outline',
};

function hrefOf(n: AppNotification): string | null {
  const href = (n.data as { href?: unknown } | null)?.href;
  return typeof href === 'string' && href.startsWith('/') ? href : null;
}

export default function NotificationsScreen() {
  const notifications = useNotifications();
  const markRead = useMarkNotificationsRead();
  const [refreshing, setRefreshing] = useState(false);
  const hasUnread = notifications.data?.some((n) => !n.read_at) ?? false;

  const open = (n: AppNotification) => {
    if (!n.read_at) markRead.mutate([n.id]);
    const href = hrefOf(n);
    // Deep-link targets are app routes stored by the server.
    if (href) router.push(href as never);
  };

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () =>
            hasUnread ? (
              <Pressable accessibilityRole="button" hitSlop={8} onPress={() => markRead.mutate(undefined)}>
                <Text variant="label" tone="primary">
                  Mark all read
                </Text>
              </Pressable>
            ) : null,
        }}
      />
      <Screen edges={['left', 'right', 'bottom']}>
        {notifications.isPending ? (
          <View className="gap-4 p-5">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} height={56} />
            ))}
          </View>
        ) : notifications.isError ? (
          <ErrorState onRetry={() => void notifications.refetch()} />
        ) : (
          <FlatList
            renderScrollComponent={renderBouncyScroll}
            data={notifications.data}
            keyExtractor={(n) => n.id}
            contentContainerClassName="grow py-2"
            ItemSeparatorComponent={() => <View className="mx-5 h-px bg-border" />}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={async () => {
                  setRefreshing(true);
                  await notifications.refetch();
                  setRefreshing(false);
                }}
              />
            }
            renderItem={({ item }) => (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${item.read_at ? '' : 'Unread. '}${item.title}. ${item.body}`}
                onPress={() => open(item)}
                className={cn('flex-row gap-3 px-5 py-3 active:bg-surface-muted', !item.read_at && 'bg-accent/10')}
              >
                <View className="h-10 w-10 items-center justify-center rounded-full bg-surface-muted">
                  <Icon name={categoryIcon[item.category]} color="primary" />
                </View>
                <View className="flex-1 gap-0.5">
                  <Text weight={item.read_at ? 'medium' : 'bold'}>{item.title}</Text>
                  <Text variant="label" tone="muted">
                    {item.body}
                  </Text>
                  <Text variant="caption" tone="muted">
                    {formatRelativeTime(item.created_at)}
                  </Text>
                </View>
                {!item.read_at ? <View className="mt-2 h-2.5 w-2.5 rounded-full bg-primary" /> : null}
              </Pressable>
            )}
            ListEmptyComponent={
              <EmptyState
                icon="notifications-outline"
                title="You're all caught up"
                message="Offer and deal updates appear here. Chat messages are in your Inbox."
              />
            }
          />
        )}
      </Screen>
    </>
  );
}
