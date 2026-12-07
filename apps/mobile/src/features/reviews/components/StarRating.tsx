import { Pressable, View } from 'react-native';
import { Icon, Text } from '@/components/ui';

const STAR_LABELS = ['Terrible', 'Poor', 'Okay', 'Good', 'Excellent'] as const;

/** Read-only stars, e.g. on review cards. */
export function Stars({ value, size = 16 }: { value: number; size?: number }) {
  return (
    <View className="flex-row" accessible accessibilityLabel={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Icon key={n} name={n <= Math.round(value) ? 'star' : 'star-outline'} size={size} color="warning" />
      ))}
    </View>
  );
}

/** Tappable 1–5 star input. */
export function StarRatingInput({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <View className="items-center gap-2">
      <View className="flex-row gap-2" accessibilityRole="radiogroup" accessibilityLabel="Rating">
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable
            key={n}
            accessibilityRole="radio"
            accessibilityLabel={`${n} star${n === 1 ? '' : 's'}, ${STAR_LABELS[n - 1]}`}
            accessibilityState={{ checked: value === n }}
            hitSlop={4}
            onPress={() => onChange(n)}
          >
            <Icon name={n <= value ? 'star' : 'star-outline'} size={40} color="warning" />
          </Pressable>
        ))}
      </View>
      <Text variant="label" tone="muted">
        {value ? STAR_LABELS[value - 1] : 'Tap to rate'}
      </Text>
    </View>
  );
}

/** "★ 4.8 (12 reviews)" or "No reviews yet" — only real, published reviews count. */
export function ratingSummary(avg: number | string, count: number): string {
  if (count <= 0) return 'No reviews yet';
  return `★ ${Number(avg).toFixed(1)} (${count} review${count === 1 ? '' : 's'})`;
}
