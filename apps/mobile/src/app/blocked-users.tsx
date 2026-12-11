import { Alert, FlatList, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { formatRelativeTime } from '@picklehub/shared';
import { Avatar, Button, EmptyState, ErrorState, Screen, Skeleton, Text, renderBouncyScroll } from '@/components/ui';
import { useBlockedUsers, useSetBlocked } from '@/features/moderation/hooks';
import { toUserMessage } from '@/lib/errors';
import { avatarUrl } from '@/lib/storage';

export default function BlockedUsersScreen() {
  const blocked = useBlockedUsers();
  const setBlocked = useSetBlocked();

  return (
    <Screen edges={['left', 'right', 'bottom']}>
      {blocked.isPending ? (
        <View className="gap-4 p-5">
          <Skeleton height={56} />
          <Skeleton height={56} />
        </View>
      ) : blocked.isError ? (
        <ErrorState onRetry={() => void blocked.refetch()} />
      ) : (
        <FlatList
          renderScrollComponent={renderBouncyScroll}
          data={blocked.data}
          keyExtractor={(b) => b.blocked?.id ?? b.created_at}
          contentContainerClassName="grow py-2"
          ItemSeparatorComponent={() => <View className="mx-5 h-px bg-border" />}
          ListHeaderComponent={
            blocked.data.length ? (
              <Text variant="caption" tone="muted" className="px-5 pb-2">
                Blocked users can&apos;t message you or make offers on your listings. They aren&apos;t told that you
                blocked them.
              </Text>
            ) : undefined
          }
          renderItem={({ item }) => {
            const u = item.blocked;
            if (!u) return null;
            const name = u.display_name ?? 'Pickle Hub user';
            return (
              <View className="flex-row items-center gap-3 px-5 py-3">
                <Pressable
                  accessibilityRole="link"
                  onPress={() => router.push({ pathname: '/user/[id]', params: { id: u.id } })}
                  className="flex-1 flex-row items-center gap-3"
                >
                  <Avatar uri={avatarUrl(u.avatar_path)} name={name} size={40} />
                  <View className="flex-1">
                    <Text weight="semibold" numberOfLines={1}>
                      {name}
                    </Text>
                    <Text variant="caption" tone="muted">
                      {u.username ? `@${u.username} · ` : ''}Blocked {formatRelativeTime(item.created_at)}
                    </Text>
                  </View>
                </Pressable>
                <Button
                  title="Unblock"
                  size="sm"
                  variant="secondary"
                  fullWidth={false}
                  disabled={setBlocked.isPending}
                  onPress={() =>
                    setBlocked.mutate(
                      { userId: u.id, block: false },
                      { onError: (e) => Alert.alert('Could not unblock', toUserMessage(e)) },
                    )
                  }
                />
              </View>
            );
          }}
          ListEmptyComponent={
            <EmptyState
              icon="ban-outline"
              title="No blocked users"
              message="You can block someone from their profile or from a chat."
            />
          }
        />
      )}
    </Screen>
  );
}
