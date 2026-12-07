import { Pressable } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Icon } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { useRequireAuth } from '@/features/auth/useRequireAuth';
import { cn } from '@/lib/cn';
import { useFavoriteIds, useToggleFavorite } from './hooks';

interface FavoriteButtonProps {
  listingId: string;
  sellerId: string;
  /** "overlay" sits on top of a photo; "plain" is for toolbars. */
  variant?: 'overlay' | 'plain';
}

export function FavoriteButton({ listingId, sellerId, variant = 'overlay' }: FavoriteButtonProps) {
  const { userId } = useAuth();
  const requireAuth = useRequireAuth();
  const { data: ids } = useFavoriteIds();
  const toggle = useToggleFavorite();

  if (userId === sellerId) return null; // can't save your own listing
  const saved = ids?.has(listingId) ?? false;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={saved ? 'Remove from favorites' : 'Save to favorites'}
      accessibilityState={{ selected: saved }}
      hitSlop={10}
      onPress={() =>
        requireAuth(() => {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          toggle.mutate({ listingId, saved });
        })
      }
      className={cn(
        'items-center justify-center active:opacity-70',
        variant === 'overlay' ? 'h-9 w-9 rounded-full bg-surface/90' : 'h-10 w-10',
      )}
    >
      <Icon
        name={saved ? 'heart' : 'heart-outline'}
        size={variant === 'overlay' ? 20 : 24}
        color={saved ? 'danger' : 'text'}
      />
    </Pressable>
  );
}
