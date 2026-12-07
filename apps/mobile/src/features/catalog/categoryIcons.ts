import type { IconName } from '@/components/ui';

/** Maps the admin-configurable `categories.icon` key to an Ionicons glyph. */
const ICONS: Record<string, IconName> = {
  paddle: 'tennisball-outline',
  ball: 'ellipse-outline',
  shoe: 'footsteps-outline',
  bag: 'bag-handle-outline',
  shirt: 'shirt-outline',
  grip: 'hand-left-outline',
  shield: 'shield-outline',
  cover: 'albums-outline',
  net: 'grid-outline',
  court: 'map-outline',
  target: 'locate-outline',
  more: 'ellipsis-horizontal-circle-outline',
};

export function categoryIcon(key: string): IconName {
  return ICONS[key] ?? 'pricetag-outline';
}
