import { memo } from 'react';
import { Pressable, View } from 'react-native';
import { formatRelativeTime } from '@picklehub/shared';
import { Avatar, Icon, Text } from '@/components/ui';
import { avatarUrl } from '@/lib/storage';
import type { Review } from '../api';
import { Stars } from './StarRating';

interface ReviewCardProps {
  review: Review;
  /** Shown when the viewer may report this review (signed in, not the author). */
  onReport?: (review: Review) => void;
}

export const ReviewCard = memo(function ReviewCard({ review, onReport }: ReviewCardProps) {
  const name = review.reviewer?.display_name ?? 'Pickle Hub user';
  return (
    <View className="gap-2 py-3">
      <View className="flex-row items-center gap-3">
        <Avatar uri={avatarUrl(review.reviewer?.avatar_path)} name={name} size={36} />
        <View className="flex-1">
          <Text weight="semibold" numberOfLines={1}>
            {name}
          </Text>
          <Text variant="caption" tone="muted" numberOfLines={1}>
            {review.reviewee_role === 'seller' ? 'Bought' : 'Sold'} {review.listing_title} ·{' '}
            {formatRelativeTime(review.created_at)}
          </Text>
        </View>
        {onReport ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Report review"
            hitSlop={10}
            onPress={() => onReport(review)}
          >
            <Icon name="flag-outline" size={18} color="text-muted" />
          </Pressable>
        ) : null}
      </View>
      <Stars value={review.rating} />
      {review.comment ? <Text tone="muted">{review.comment}</Text> : null}
    </View>
  );
});
