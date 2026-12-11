import { useMemo, useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { BouncyScrollView, Icon, Sheet, Skeleton, Text } from '@/components/ui';
import { CategoryGrid } from './CategoryGrid';
import { CategoryIcon } from './CategoryIcon';
import type { Category } from './api';
import { useCategories } from './hooks';

/** The everyday categories shown on Home, in this order; the rest live behind "View all". */
const QUICK_SLUGS = ['paddles', 'balls', 'shoes', 'bags', 'apparel'];
/** Shorter labels where the full category name doesn't fit a tile. */
const SHORT_LABELS: Record<string, string> = { shoes: 'Shoes' };

const VISIBLE = 5;
const GAP = 8;
const SIDE_PADDING = 16;
const MIN_TILE_WIDTH = 64;

interface CategoryListProps {
  onSelect: (categoryId: string) => void;
}

function pickQuickCategories(all: Category[]): Category[] {
  const bySlug = new Map(all.map((c) => [c.slug, c]));
  const quick = QUICK_SLUGS.map((slug) => bySlug.get(slug)).filter((c): c is Category => !!c);
  // If an admin renamed or retired one of them, fill up from the configured sort order.
  for (const c of all) {
    if (quick.length >= VISIBLE) break;
    if (!quick.includes(c)) quick.push(c);
  }
  return quick;
}

/** "Browse categories": five equal tiles that scroll sideways on narrow screens, plus "View all". */
export function CategoryList({ onSelect }: CategoryListProps) {
  const { width } = useWindowDimensions();
  const { data, isPending, isError, refetch } = useCategories();
  const [allOpen, setAllOpen] = useState(false);
  const quick = useMemo(() => (data ? pickQuickCategories(data) : []), [data]);

  // Five tiles fill the row on common phones; below MIN_TILE_WIDTH the row scrolls instead.
  const tileWidth = Math.max(MIN_TILE_WIDTH, Math.floor((width - SIDE_PADDING * 2 - GAP * (VISIBLE - 1)) / VISIBLE));

  return (
    <View className="gap-3">
      <View className="flex-row items-center justify-between px-4">
        <Text variant="section">Browse categories</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="View all categories"
          hitSlop={12}
          onPress={() => setAllOpen(true)}
          className="flex-row items-center gap-0.5 active:opacity-70"
        >
          <Text variant="label" tone="primary">
            View all
          </Text>
          <Icon name="chevron-forward" size={16} color="primary" />
        </Pressable>
      </View>

      {isError ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => void refetch()}
          className="mx-4 h-20 items-center justify-center rounded-md border border-border bg-surface"
        >
          <Text variant="label" tone="muted">
            Couldn’t load categories. Tap to retry.
          </Text>
        </Pressable>
      ) : (
        <BouncyScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: GAP, paddingHorizontal: SIDE_PADDING }}
        >
          {isPending
            ? Array.from({ length: VISIBLE }, (_, i) => (
                <Skeleton key={i} width={tileWidth} height={84} className="rounded-md" />
              ))
            : quick.map((category) => (
                <Pressable
                  key={category.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Browse ${category.name}`}
                  onPress={() => onSelect(category.id)}
                  style={{ width: tileWidth }}
                  className="h-[84px] items-center justify-center gap-2 rounded-md border border-border bg-surface px-1 active:opacity-70"
                >
                  <CategoryIcon iconKey={category.icon} size={28} />
                  <Text variant="label" numberOfLines={1}>
                    {SHORT_LABELS[category.slug] ?? category.name}
                  </Text>
                </Pressable>
              ))}
        </BouncyScrollView>
      )}

      <Sheet visible={allOpen} title="All categories" onClose={() => setAllOpen(false)}>
        <CategoryGrid
          onSelect={(categoryId) => {
            setAllOpen(false);
            onSelect(categoryId);
          }}
        />
      </Sheet>
    </View>
  );
}
