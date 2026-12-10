import { View } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import type { ColorName } from '@/theme/tokens';

interface PickleballIconProps {
  size?: number;
  color?: ColorName;
}

/**
 * Outline pickleball: a ring with the ball's signature pattern of round holes
 * (one centre hole, an inner ring of 5, an outer ring of 10). Neither Ionicons
 * nor MaterialCommunityIcons has one, so it is drawn with plain Views to avoid
 * a native SVG dependency. Sized to sit in the same box as a font icon of
 * `size`. Decorative, like `Icon`.
 */
export function PickleballIcon({ size = 22, color = 'text' }: PickleballIconProps) {
  const { colors } = useTheme();
  const tint = colors[color];

  const ball = size * 0.86;
  const stroke = Math.max(1.5, size * 0.08);
  const center = size / 2;

  const holes: { x: number; y: number; d: number }[] = [{ x: 0, y: 0, d: size * 0.13 }];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    holes.push({ x: Math.cos(a) * size * 0.2, y: Math.sin(a) * size * 0.2, d: size * 0.11 });
  }
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2 + Math.PI / 10;
    holes.push({ x: Math.cos(a) * size * 0.315, y: Math.sin(a) * size * 0.315, d: size * 0.075 });
  }

  return (
    <View
      style={{ width: size, height: size }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View
        style={{
          position: 'absolute',
          left: center - ball / 2,
          top: center - ball / 2,
          width: ball,
          height: ball,
          borderRadius: ball / 2,
          borderWidth: stroke,
          borderColor: tint,
        }}
      />
      {holes.map((h, i) => (
        <View
          key={i}
          style={{
            position: 'absolute',
            left: center + h.x - h.d / 2,
            top: center + h.y - h.d / 2,
            width: h.d,
            height: h.d,
            borderRadius: h.d / 2,
            backgroundColor: tint,
          }}
        />
      ))}
    </View>
  );
}
