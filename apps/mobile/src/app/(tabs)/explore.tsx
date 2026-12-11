import { useMemo, useState } from 'react';
import { Keyboard, Pressable, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Badge, Chip, Icon, Input, Screen, Text, type IconName } from '@/components/ui';
import { useCategories } from '@/features/catalog/hooks';
import { ProductGrid } from '@/features/listings/components/ProductGrid';
import { useSearch, useSuggestions } from '@/features/listings/hooks';
import { countActiveFilters, FilterSheet, type Filters } from '@/features/search/FilterSheet';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import { useRecentSearchStore } from '@/stores/recentSearchStore';

const SUGGESTION_ICON: Record<string, IconName> = {
  brand: 'pricetag-outline',
  category: 'grid-outline',
  listing: 'search',
};

export default function ExploreScreen() {
  const params = useLocalSearchParams<{ categoryId?: string; q?: string; filters?: string }>();
  const [text, setText] = useState(params.q ?? '');
  const [focused, setFocused] = useState(false);
  const [filters, setFilters] = useState<Filters>({ categoryId: params.categoryId });
  const [filtersOpen, setFiltersOpen] = useState(!!params.filters);
  const recent = useRecentSearchStore();
  const categories = useCategories();

  // Home category taps / deep links change the route param: adopt it during render
  // (React's "adjust state when a prop changes" pattern; no effect needed).
  const [seenCategoryParam, setSeenCategoryParam] = useState(params.categoryId);
  if (params.categoryId !== seenCategoryParam) {
    setSeenCategoryParam(params.categoryId);
    if (params.categoryId) setFilters((f) => ({ ...f, categoryId: params.categoryId, attributes: undefined }));
  }
  // Home's filter button passes a new `filters` token each time it should open the sheet.
  const [seenFiltersParam, setSeenFiltersParam] = useState(params.filters);
  if (params.filters !== seenFiltersParam) {
    setSeenFiltersParam(params.filters);
    if (params.filters) setFiltersOpen(true);
  }

  const query = useDebouncedValue(text.trim(), 350);
  const searchParams = useMemo(() => ({ ...filters, query: query || undefined }), [filters, query]);
  const results = useSearch(searchParams);
  const suggestions = useSuggestions(focused ? text : '');
  const items = useMemo(() => results.data?.pages.flat() ?? [], [results.data]);

  const submit = (term: string) => {
    setText(term);
    recent.add(term);
    setFocused(false);
    Keyboard.dismiss();
  };

  const activeCount = countActiveFilters(filters);
  const categoryName = categories.data?.find((c) => c.id === filters.categoryId)?.name;
  const showOverlay =
    focused && (text.trim().length >= 2 ? (suggestions.data?.length ?? 0) > 0 : recent.terms.length > 0);

  return (
    <Screen contentClassName="pt-2">
      <View className="gap-3 px-5 pb-3">
        <Text variant="title">Explore</Text>
        <Input
          leftIcon="search"
          placeholder="Search paddles, shoes, brands…"
          value={text}
          onChangeText={setText}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onSubmitEditing={() => submit(text)}
          returnKeyType="search"
          autoCorrect={false}
          clearButtonMode="while-editing"
          accessibilityLabel="Search listings"
        />
        <View className="flex-row flex-wrap items-center gap-2">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Filters${activeCount ? `, ${activeCount} active` : ''}`}
            onPress={() => setFiltersOpen(true)}
            hitSlop={4}
            className="h-9 flex-row items-center gap-1.5 rounded-full border border-border bg-surface px-3.5"
          >
            <Icon name="options-outline" size={16} />
            <Text variant="label">Filters</Text>
            {activeCount ? <Badge label={String(activeCount)} tone="primary" /> : null}
          </Pressable>
          {categoryName ? (
            <Chip
              label={categoryName}
              selected
              icon="close"
              onPress={() => setFilters((f) => ({ ...f, categoryId: undefined, attributes: undefined }))}
            />
          ) : null}
          {activeCount > 0 ? (
            <Pressable accessibilityRole="button" onPress={() => setFilters({ sort: filters.sort })} hitSlop={8}>
              <Text variant="label" tone="primary">
                Clear all
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      {showOverlay ? (
        <View className="flex-1 px-5">
          {text.trim().length >= 2 ? (
            suggestions.data?.map((s) => (
              <Pressable
                key={`${s.kind}-${s.label}`}
                accessibilityRole="button"
                onPress={() => {
                  if (s.kind === 'category' && s.ref_id) {
                    setFilters((f) => ({ ...f, categoryId: s.ref_id!, attributes: undefined }));
                    submit('');
                  } else if (s.kind === 'brand' && s.ref_id) {
                    setFilters((f) => ({ ...f, brandIds: [s.ref_id!] }));
                    submit('');
                  } else submit(s.label);
                }}
                className="flex-row items-center gap-3 border-b border-border py-3.5"
              >
                <Icon name={SUGGESTION_ICON[s.kind] ?? 'search'} size={18} color="text-muted" />
                <Text className="flex-1" numberOfLines={1}>
                  {s.label}
                </Text>
                <Text variant="caption" tone="muted">
                  {s.kind === 'listing' ? '' : s.kind}
                </Text>
              </Pressable>
            ))
          ) : (
            <>
              <View className="flex-row items-center justify-between py-2">
                <Text variant="label" tone="muted">
                  Recent searches
                </Text>
                <Pressable accessibilityRole="button" onPress={recent.clear} hitSlop={8}>
                  <Text variant="label" tone="primary">
                    Clear
                  </Text>
                </Pressable>
              </View>
              {recent.terms.map((t) => (
                <View key={t} className="flex-row items-center border-b border-border">
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => submit(t)}
                    className="flex-1 flex-row items-center gap-3 py-3.5"
                  >
                    <Icon name="time-outline" size={18} color="text-muted" />
                    <Text>{t}</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${t}`}
                    onPress={() => recent.remove(t)}
                    hitSlop={10}
                  >
                    <Icon name="close" size={18} color="text-muted" />
                  </Pressable>
                </View>
              ))}
            </>
          )}
        </View>
      ) : (
        <ProductGrid
          data={items}
          isPending={results.isPending}
          isError={results.isError}
          onRetry={() => void results.refetch()}
          onRefresh={() => void results.refetch()}
          refreshing={results.isRefetching && !results.isFetchingNextPage}
          onEndReached={() => {
            if (results.hasNextPage && !results.isFetchingNextPage) void results.fetchNextPage();
          }}
          isFetchingMore={results.isFetchingNextPage}
          empty={{
            icon: 'search-outline',
            title: query || activeCount ? 'No matching gear' : 'No listings yet',
            message:
              query || activeCount ? 'Try another search or remove some filters.' : 'Be the first to list your gear!',
            actionLabel: activeCount ? 'Clear filters' : undefined,
            onAction: activeCount ? () => setFilters({ sort: filters.sort }) : undefined,
          }}
        />
      )}

      <FilterSheet
        visible={filtersOpen}
        value={filters}
        onClose={() => setFiltersOpen(false)}
        onApply={(f) => {
          setFilters(f);
          setFiltersOpen(false);
        }}
      />
    </Screen>
  );
}
