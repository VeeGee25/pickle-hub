import { FlatList, Pressable, View } from 'react-native';
import { Text } from '@/components/ui';
import type { ListingCard } from '../types';
import { ProductCard, ProductCardSkeleton } from './ProductCard';

interface ListingRailProps {
  title: string;
  subtitle?: string;
  data: ListingCard[] | undefined;
  isPending: boolean;
  onSeeAll?: () => void;
  /** Hide the whole section when there is nothing to show (no fake placeholders). */
  hideWhenEmpty?: boolean;
}

const CARD_WIDTH = 164;

/** Horizontal home-screen section of product cards. */
export function ListingRail({ title, subtitle, data, isPending, onSeeAll, hideWhenEmpty = true }: ListingRailProps) {
  if (!isPending && hideWhenEmpty && (!data || data.length === 0)) return null;

  return (
    <View className="gap-3">
      <View className="flex-row items-end justify-between px-5">
        <View className="flex-1">
          <Text variant="heading">{title}</Text>
          {subtitle ? (
            <Text variant="caption" tone="muted">
              {subtitle}
            </Text>
          ) : null}
        </View>
        {onSeeAll ? (
          <Pressable accessibilityRole="link" hitSlop={8} onPress={onSeeAll}>
            <Text variant="label" tone="primary">
              See all
            </Text>
          </Pressable>
        ) : null}
      </View>
      {isPending ? (
        <View className="flex-row gap-3 px-5">
          {[0, 1].map((i) => (
            <View key={i} style={{ width: CARD_WIDTH }}>
              <ProductCardSkeleton />
            </View>
          ))}
        </View>
      ) : (
        <FlatList
          horizontal
          data={data}
          keyExtractor={(item) => item.id}
          showsHorizontalScrollIndicator={false}
          contentContainerClassName="gap-3 px-5"
          renderItem={({ item }) => <ProductCard listing={item} width={CARD_WIDTH} />}
          initialNumToRender={3}
          windowSize={5}
        />
      )}
    </View>
  );
}
