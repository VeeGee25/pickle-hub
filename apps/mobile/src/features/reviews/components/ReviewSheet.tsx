import { useState } from 'react';
import { Alert } from 'react-native';
import { reviewSchema, LIMITS } from '@picklehub/shared';
import { Button, Input, Sheet, Text } from '@/components/ui';
import { toUserMessage } from '@/lib/errors';
import { useSubmitReview } from '../hooks';
import { StarRatingInput } from './StarRating';

interface ReviewSheetProps {
  visible: boolean;
  onClose: () => void;
  transactionId: string;
  reviewee: { id: string; name: string; role: 'buyer' | 'seller' };
}

export function ReviewSheet({ visible, onClose, transactionId, reviewee }: ReviewSheetProps) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [error, setError] = useState<string | null>(null);
  const submit = useSubmitReview(transactionId, reviewee.id);

  const send = () => {
    const parsed = reviewSchema.safeParse({ rating, comment });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Check your review');
      return;
    }
    submit.mutate(parsed.data, {
      onSuccess: () => {
        onClose();
        Alert.alert('Thanks for your review', 'It now appears on their profile.');
      },
      onError: (e) => setError(toUserMessage(e)),
    });
  };

  return (
    <Sheet
      visible={visible}
      title={`Review ${reviewee.name}`}
      onClose={onClose}
      footer={<Button title="Post review" loading={submit.isPending} onPress={send} />}
    >
      <Text tone="muted">
        How was dealing with {reviewee.name} as a {reviewee.role}? Reviews are public and can&apos;t be edited later.
      </Text>
      <StarRatingInput
        value={rating}
        onChange={(v) => {
          setRating(v);
          setError(null);
        }}
      />
      <Input
        label="Comment (optional)"
        value={comment}
        onChangeText={setComment}
        placeholder="e.g. Item as described, on time at the meetup"
        multiline
        maxLength={LIMITS.reviewCommentMax}
        className="min-h-24 py-3 font-sans text-base text-text"
        textAlignVertical="top"
        hint="Stick to the deal. Don't include phone numbers or personal details."
      />
      {error ? <Text tone="danger">{error}</Text> : null}
    </Sheet>
  );
}
