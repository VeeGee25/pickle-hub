import { FlatList, Pressable, View } from 'react-native';
import { Icon, Text, renderBouncyScroll } from '@/components/ui';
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
  /** Horizontal page margin, to line up with the surrounding screen. */
  inset?: number;
}

const CARD_WIDTH = 164;

/** Horizontal home-screen section of product cards. */
export function ListingRail({
  title,
  subtitle,
  data,
  isPending,
  onSeeAll,
  hideWhenEmpty = true,
  inset = 20,
}: ListingRailProps) {
  if (!isPending && hideWhenEmpty && (!data || data.length === 0)) return null;

  return (
    <View className="gap-3">
      <View className="flex-row items-end justify-between gap-3" style={{ paddingHorizontal: inset }}>
        <View className="flex-1">
          <Text variant="section" accessibilityRole="header">
            {title}
          </Text>
          {subtitle ? (
            <Text variant="caption" tone="muted">
              {subtitle}
            </Text>
          ) : null}
        </View>
        {onSeeAll ? (
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={`View all ${title}`}
            hitSlop={12}
            onPress={onSeeAll}
            className="flex-row items-center gap-0.5 active:opacity-70"
          >
            <Text variant="label" tone="primary">
              View all
            </Text>
            <Icon name="chevron-forward" size={16} color="primary" />
          </Pressable>
        ) : null}
      </View>
      {isPending ? (
        <View className="flex-row gap-3" style={{ paddingHorizontal: inset }}>
          {[0, 1].map((i) => (
            <View key={i} style={{ width: CARD_WIDTH }}>
              <ProductCardSkeleton />
            </View>
          ))}
        </View>
      ) : (
        <FlatList
          horizontal
          renderScrollComponent={renderBouncyScroll}
          data={data}
          keyExtractor={(item) => item.id}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 12, paddingHorizontal: inset }}
          renderItem={({ item }) => <ProductCard listing={item} width={CARD_WIDTH} />}
          initialNumToRender={3}
          windowSize={5}
        />
      )}
    </View>
  );
}
