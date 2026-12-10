import { View } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import type { ColorName } from '@/theme/tokens';

interface PaddleIconProps {
  size?: number;
  color?: ColorName;
}

/**
 * Outline pickleball paddle, tilted 45° with the face top-right. Proportions
 * follow a standard paddle (~16" long, ~8" wide): a squared, round-cornered
 * face about 11:8 and a straight handle about a third of the total length, unlike
 * the round table-tennis bat in the icon fonts. Drawn with plain Views (no SVG
 * dependency) to fill the same box as a font icon of `size`. Decorative.
 */
export function PaddleIcon({ size = 22, color = 'text' }: PaddleIconProps) {
  const { colors } = useTheme();
  const tint = colors[color];

  const length = size * 0.92;
  const faceH = length * 0.66;
  const faceW = faceH * 0.73;
  const handleW = faceW * 0.26;
  const stroke = Math.max(1.5, size * 0.08);

  return (
    <View
      style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View style={{ width: faceW, height: length, alignItems: 'center', transform: [{ rotate: '45deg' }] }}>
        {/* Face */}
        <View
          style={{
            width: faceW,
            height: faceH,
            borderWidth: stroke,
            borderColor: tint,
            borderTopLeftRadius: faceW * 0.34,
            borderTopRightRadius: faceW * 0.34,
            borderBottomLeftRadius: faceW * 0.24,
            borderBottomRightRadius: faceW * 0.24,
          }}
        />
        {/* Handle, overlapping the face's bottom edge */}
        <View
          style={{
            width: handleW,
            height: length - faceH + stroke,
            marginTop: -stroke,
            backgroundColor: tint,
            borderBottomLeftRadius: handleW * 0.4,
            borderBottomRightRadius: handleW * 0.4,
          }}
        />
      </View>
    </View>
  );
}
