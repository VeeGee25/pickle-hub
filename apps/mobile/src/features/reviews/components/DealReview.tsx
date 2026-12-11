import { useState } from 'react';
import { router } from 'expo-router';
import { canReviewDeal } from '@picklehub/shared';
import { Button, Card, Text } from '@/components/ui';
import { useRequireActive } from '@/features/auth/useRequireActive';
import { useMyDealReview } from '../hooks';
import { ReviewSheet } from './ReviewSheet';
import { Stars } from './StarRating';

interface DealReviewProps {
  transactionId: string;
  completedAt: string | null;
  other: { id: string; display_name: string | null };
  /** The other party's role in the deal. */
  otherRole: 'buyer' | 'seller';
}

/** Shown on a completed deal: leave a review, or see the one you left. */
export function DealReview({ transactionId, completedAt, other, otherRole }: DealReviewProps) {
  const mine = useMyDealReview(transactionId);
  const [open, setOpen] = useState(false);
  const requireActive = useRequireActive();
  const name = other.display_name ?? 'them';

  if (mine.isPending) return null;
  if (mine.data) {
    return (
      <Card variant="muted" className="gap-2">
        <Text weight="semibold">Your review of {name}</Text>
        <Stars value={mine.data.rating} />
        {mine.data.comment ? <Text tone="muted">{mine.data.comment}</Text> : null}
        {mine.data.status === 'hidden' ? (
          <Text variant="caption" tone="muted">
            This review was hidden by a moderator.
          </Text>
        ) : null}
      </Card>
    );
  }
  if (!canReviewDeal(completedAt)) {
    return (
      <Text variant="caption" tone="muted">
        The 30-day review period for this deal has ended.
      </Text>
    );
  }
  return (
    <>
      <Card className="gap-3">
        <Text weight="semibold">How did it go with {name}?</Text>
        <Text variant="label" tone="muted">
          Your review helps other players. You can leave it up to 30 days after the deal.
        </Text>
        <Button
          title="Leave a review"
          icon="star-outline"
          onPress={() => requireActive('leave reviews', () => setOpen(true))}
        />
        <Button
          title={`See ${name}'s profile`}
          variant="ghost"
          size="sm"
          onPress={() => router.push({ pathname: '/user/[id]', params: { id: other.id } })}
        />
      </Card>
      <ReviewSheet
        visible={open}
        onClose={() => setOpen(false)}
        transactionId={transactionId}
        reviewee={{ id: other.id, name, role: otherRole }}
      />
    </>
  );
}
