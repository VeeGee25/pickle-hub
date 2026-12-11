import type { ReactElement } from 'react';
import { ActivityIndicator, RefreshControl, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { BouncyScrollView, EmptyState, ErrorState, type IconName } from '@/components/ui';
import type { ListingCard } from '../types';
import { ProductCard, ProductCardSkeleton } from './ProductCard';

interface ProductGridProps {
  data: ListingCard[];
  isPending: boolean;
  isError: boolean;
  onRetry: () => void;
  onRefresh?: () => void;
  refreshing?: boolean;
  onEndReached?: () => void;
  isFetchingMore?: boolean;
  empty: { icon: IconName; title: string; message?: string; actionLabel?: string; onAction?: () => void };
  header?: ReactElement;
  showStatus?: boolean;
}

/** Two-column, virtualised product grid with skeleton, empty, error, refresh and pagination states. */
export function ProductGrid({
  data,
  isPending,
  isError,
  onRetry,
  onRefresh,
  refreshing = false,
  onEndReached,
  isFetchingMore = false,
  empty,
  header,
  showStatus,
}: ProductGridProps) {
  if (isPending) {
    return (
      <View className="flex-1 px-4">
        {header}
        <View className="flex-row flex-wrap gap-3">
          {Array.from({ length: 6 }, (_, i) => (
            <View key={i} className="w-[48%]">
              <ProductCardSkeleton />
            </View>
          ))}
        </View>
      </View>
    );
  }

  return (
    <FlashList
      data={data}
      numColumns={2}
      keyExtractor={(item) => item.id}
      renderItem={({ item, index }) => (
        <View className={index % 2 === 0 ? 'pb-3 pl-4 pr-1.5' : 'pb-3 pl-1.5 pr-4'}>
          <ProductCard listing={item} showStatus={showStatus} />
        </View>
      )}
      ListHeaderComponent={header}
      ListEmptyComponent={isError ? <ErrorState onRetry={onRetry} /> : <EmptyState {...empty} />}
      ListFooterComponent={isFetchingMore ? <ActivityIndicator className="py-6" /> : <View className="h-6" />}
      onEndReached={onEndReached}
      onEndReachedThreshold={0.5}
      refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} /> : undefined}
      keyboardDismissMode="on-drag"
      showsVerticalScrollIndicator={false}
      renderScrollComponent={BouncyScrollView}
    />
  );
}
