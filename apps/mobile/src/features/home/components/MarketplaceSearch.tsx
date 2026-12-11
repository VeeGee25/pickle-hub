import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Icon, Text } from '@/components/ui';

/**
 * Home's search entry point. Searching happens on Explore; the filter button
 * opens Explore with its filter sheet already showing.
 */
export function MarketplaceSearch() {
  return (
    <View className="h-12 flex-row items-center rounded-md border border-border-strong bg-surface">
      <Pressable
        accessibilityRole="search"
        accessibilityLabel="Search pickleball gear"
        onPress={() => router.navigate('/explore')}
        className="h-full flex-1 flex-row items-center gap-3 pl-4 pr-2 active:opacity-70"
      >
        <Icon name="search" size={20} color="text-muted" />
        <Text tone="muted" numberOfLines={1} className="flex-1">
          Search paddles, shoes, bags…
        </Text>
      </Pressable>
      <View className="h-6 w-px bg-border" />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Search filters"
        // A fresh value each time, so Explore reopens the sheet even if it was opened this way before.
        onPress={() => router.navigate({ pathname: '/explore', params: { filters: String(Date.now()) } })}
        className="h-full w-12 items-center justify-center active:opacity-70"
      >
        <Icon name="options-outline" size={22} />
      </Pressable>
    </View>
  );
}
