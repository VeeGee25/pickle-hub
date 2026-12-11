import { memo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, View } from 'react-native';
import { router } from 'expo-router';
import { formatPHP, formatRelativeTime, isOpenTransaction, TRANSACTION_STATUS_LABELS } from '@picklehub/shared';
import { Badge, EmptyState, ErrorState, Screen, Skeleton, Text, renderBouncyScroll } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import type { TransactionDetail } from '@/features/transactions/api';
import { useMyTransactions } from '@/features/transactions/hooks';

const tone = {
  reserved: 'warning',
  arrangement_pending: 'warning',
  completed: 'success',
  cancelled: 'neutral',
  disputed: 'danger',
} as const;

const DealRow = memo(function DealRow({ t, myId }: { t: TransactionDetail; myId: string }) {
  const buying = t.buyer_id === myId;
  const other = buying ? t.seller : t.buyer;
  const needsMe =
    isOpenTransaction(t.status) && t.status !== 'disputed' && !(buying ? t.buyer_confirmed_at : t.seller_confirmed_at);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/transaction/[id]', params: { id: t.id } })}
      className="gap-1 px-5 py-3 active:bg-surface-muted"
    >
      <View className="flex-row items-center gap-2">
        <Text weight="semibold" numberOfLines={1} className="flex-1">
          {t.listing?.title ?? 'Listing no longer available'}
        </Text>
        <Badge label={TRANSACTION_STATUS_LABELS[t.status]} tone={tone[t.status]} />
      </View>
      <Text variant="label" tone="primary">
        {formatPHP(t.agreed_price_php)}
      </Text>
      <Text variant="caption" tone="muted">
        {buying ? `Buying from ${other.display_name}` : `Selling to ${other.display_name}`} ·{' '}
        {formatRelativeTime(t.created_at)}
        {needsMe ? ' · Needs your confirmation' : ''}
      </Text>
    </Pressable>
  );
});

export default function TransactionsScreen() {
  const { userId } = useAuth();
  const deals = useMyTransactions();
  const [refreshing, setRefreshing] = useState(false);

  return (
    <Screen edges={['left', 'right', 'bottom']}>
      {deals.isPending ? (
        <View className="gap-4 p-5">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} height={64} />
          ))}
        </View>
      ) : deals.isError ? (
        <ErrorState onRetry={() => void deals.refetch()} />
      ) : (
        <FlatList
          renderScrollComponent={renderBouncyScroll}
          data={deals.data}
          keyExtractor={(t) => t.id}
          renderItem={({ item }) => <DealRow t={item} myId={userId ?? ''} />}
          ItemSeparatorComponent={() => <View className="mx-5 h-px bg-border" />}
          contentContainerClassName="grow py-2"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={async () => {
                setRefreshing(true);
                await deals.refetch();
                setRefreshing(false);
              }}
            />
          }
          ListEmptyComponent={
            <EmptyState
              icon="receipt-outline"
              title="No deals yet"
              message="When an offer is accepted, the deal appears here so you can arrange the handover and confirm it."
            />
          }
        />
      )}
    </Screen>
  );
}
