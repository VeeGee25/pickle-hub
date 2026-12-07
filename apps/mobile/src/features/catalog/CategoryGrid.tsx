import { Pressable, View } from 'react-native';
import { ErrorState, Icon, Skeleton, Text } from '@/components/ui';
import { categoryIcon } from './categoryIcons';
import { useCategories } from './hooks';

interface CategoryGridProps {
  onSelect?: (categoryId: string) => void;
}

/** Horizontal-wrapping grid of categories, loaded from the database. */
export function CategoryGrid({ onSelect }: CategoryGridProps) {
  const { data, isPending, isError, refetch } = useCategories();

  if (isPending) {
    return (
      <View className="flex-row flex-wrap gap-3">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} width="22%" height={84} className="rounded-lg" />
        ))}
      </View>
    );
  }
  if (isError) return <ErrorState onRetry={() => void refetch()} />;

  return (
    <View className="flex-row flex-wrap justify-between gap-y-3">
      {data.map((category) => (
        <Pressable
          key={category.id}
          accessibilityRole="button"
          accessibilityLabel={category.name}
          onPress={() => onSelect?.(category.id)}
          className="w-[23%] items-center gap-2 active:opacity-70"
        >
          <View className="h-14 w-14 items-center justify-center rounded-lg bg-surface-muted">
            <Icon name={categoryIcon(category.icon)} size={26} color="primary" />
          </View>
          <Text variant="caption" weight="medium" numberOfLines={2} className="text-center">
            {category.name}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
