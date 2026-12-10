import { Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { Icon, Text } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';

// Temporary art cropped from the design reference; replace with a full-resolution photo (see docs).
const PROMO_IMAGE = require('../../../../assets/images/promo-gear.jpg');

/** Steps of the fade from the card colour into the photo (no gradient dependency needed). */
const FADE_STEPS = 12;

interface SellerPromoCardProps {
  onSell: () => void;
}

/** Static editorial card inviting players to list their gear. */
export function SellerPromoCard({ onSell }: SellerPromoCardProps) {
  const { colors } = useTheme();

  return (
    <View className="min-h-[188px] overflow-hidden rounded-md border border-border bg-surface">
      <View
        className="absolute bottom-0 right-0 top-0 w-[58%]"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Image source={PROMO_IMAGE} style={{ flex: 1 }} contentFit="cover" contentPosition="right center" />
        {/* Light, even dimming so the photo sits behind the text instead of competing with it. */}
        <View className="absolute inset-0 bg-background/15" />
        {/* Fade the photo's left edge into the card so the copy stays readable where they overlap. */}
        <View className="absolute bottom-0 left-0 top-0 w-1/2 flex-row">
          {Array.from({ length: FADE_STEPS }, (_, i) => (
            <View
              key={i}
              style={{ flex: 1, backgroundColor: colors.surface, opacity: 1 - (i + 1) / (FADE_STEPS + 1) }}
            />
          ))}
        </View>
      </View>

      <View className="w-[62%] gap-2 p-5">
        <Text variant="section" accessibilityRole="header" style={{ fontSize: 22, lineHeight: 27 }}>
          Give your gear a second serve
        </Text>
        <Text variant="label" weight="regular" tone="muted" style={{ lineHeight: 20 }}>
          Resell your pickleball gear and get it into the hands of players near you.
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Sell an item"
          onPress={() => {
            void Haptics.selectionAsync();
            onSell();
          }}
          className="mt-2 h-11 flex-row items-center gap-2 self-start rounded-md bg-accent px-4 active:opacity-80"
        >
          <Text weight="semibold" className="text-accent-foreground">
            Sell an item
          </Text>
          <Icon name="arrow-forward" size={18} color="accent-foreground" />
        </Pressable>
      </View>
    </View>
  );
}
