import { View } from 'react-native';
import { router } from 'expo-router';
import { useFavoriteListings } from '@/features/favorites/hooks';
import { ProductGrid } from '@/features/listings/components/ProductGrid';

export default function FavoritesScreen() {
  const favorites = useFavoriteListings();
  return (
    <View className="flex-1 bg-background pt-3">
      <ProductGrid
        data={favorites.data ?? []}
        isPending={favorites.isPending}
        isError={favorites.isError}
        onRetry={() => void favorites.refetch()}
        onRefresh={() => void favorites.refetch()}
        refreshing={favorites.isRefetching}
        empty={{
          icon: 'heart-outline',
          title: 'No saved items yet',
          message: 'Tap the heart on any listing to save it here.',
          actionLabel: 'Browse gear',
          onAction: () => router.navigate('/explore'),
        }}
      />
    </View>
  );
}
