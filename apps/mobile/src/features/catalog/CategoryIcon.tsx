import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { PaddleIcon } from '@/components/ui/PaddleIcon';
import { PickleballIcon } from '@/components/ui/PickleballIcon';
import { useTheme } from '@/theme/ThemeProvider';
import type { ColorName } from '@/theme/tokens';
import { categoryIcon } from './categoryIcons';

interface CategoryIconProps {
  /** The `categories.icon` key from the database. */
  iconKey: string;
  size?: number;
  color?: ColorName;
}

/** Decorative, theme-aware category glyph. */
export function CategoryIcon({ iconKey, size = 28, color = 'primary' }: CategoryIconProps) {
  const { colors } = useTheme();
  // No icon font ships a pickleball or a pickleball paddle, so draw them.
  if (iconKey === 'paddle') return <PaddleIcon size={size} color={color} />;
  if (iconKey === 'ball') return <PickleballIcon size={size} color={color} />;
  return (
    <MaterialCommunityIcons
      name={categoryIcon(iconKey)}
      size={size}
      color={colors[color]}
      accessibilityElementsHidden
      importantForAccessibility="no"
    />
  );
}
