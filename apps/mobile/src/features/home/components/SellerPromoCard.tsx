import { Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { Icon, Text } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';

// Product shot (paddle, bag, ball, towel); subject sits right of centre, hence the right-anchored crop.
const PROMO_IMAGE = require('../../../../assets/images/promo-gear.jpg');

/**
 * Eased left-to-right fade from the card colour into the photo, as a native CSS gradient.
 * Extra stops follow an ease-out curve so there's no visible edge where the fade ends.
 * Colours are 6-digit hex theme tokens; the appended byte is the alpha.
 */
function fadeGradient(hex: string) {
  // Held strong under the copy column (~left 55%), then eased out before the gear on the right.
  const stops: [alpha: number, at: number][] = [
    [0.88, 0],
    [0.86, 30],
    [0.78, 44],
    [0.6, 56],
    [0.36, 66],
    [0.15, 76],
    [0.04, 85],
    [0, 92],
  ];
  const parts = stops.map(
    ([a, at]) => `${hex}${Math.round(a * 255).toString(16).padStart(2, '0')} ${at}%`,
  );
  return `linear-gradient(to right, ${parts.join(', ')})`;
}

interface SellerPromoCardProps {
  onSell: () => void;
}

/** Static editorial card inviting players to list their gear. */
export function SellerPromoCard({ onSell }: SellerPromoCardProps) {
  const { colors } = useTheme();
  // Soft glow in the card colour that lifts the copy off any busy patch of the photo.
  const halo = { textShadowColor: colors.surface, textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 8 };

  return (
    <View className="min-h-[188px] overflow-hidden rounded-md border border-border bg-surface">
      <View
        className="absolute inset-0"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Image source={PROMO_IMAGE} style={{ flex: 1 }} contentFit="cover" contentPosition="right center" />
        {/* Light wash over the left so the copy stays readable while the photo shows through. */}
        <View className="absolute inset-0" style={{ backgroundImage: fadeGradient(colors.surface) }} />
      </View>

      <View className="w-[58%] gap-2 p-5">
        <Text
          variant="section"
          accessibilityRole="header"
          style={{ fontSize: 22, lineHeight: 27, ...halo }}
        >
          Give your gear a second serve
        </Text>
        {/* Full text colour (not muted): the grey loses contrast over the photo. */}
        <Text variant="label" weight="medium" style={{ lineHeight: 20, ...halo }}>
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
