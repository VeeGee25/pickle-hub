import type { ComponentProps } from 'react';
import type MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

export type CategoryGlyph = ComponentProps<typeof MaterialCommunityIcons>['name'];

/**
 * Maps the admin-configurable `categories.icon` key to one outline icon family
 * (MaterialCommunityIcons ships with @expo/vector-icons and, unlike Ionicons,
 * has a paddle and a sneaker), so every category tile reads as one set.
 */
const ICONS: Record<string, CategoryGlyph> = {
  paddle: 'table-tennis',
  shoe: 'shoe-sneaker',
  bag: 'bag-personal-outline',
  shirt: 'tshirt-crew-outline',
  grip: 'hand-back-right-outline',
  shield: 'shield-outline',
  cover: 'wallet-outline',
  net: 'grid',
  court: 'soccer-field',
  target: 'target',
  more: 'dots-horizontal-circle-outline',
};

export function categoryIcon(key: string): CategoryGlyph {
  return ICONS[key] ?? 'tag-outline';
}
