import { memo } from 'react';
import { View } from 'react-native';
import { availableOfferActions, formatPHP, OFFER_STATUS_LABELS, type OfferAction } from '@picklehub/shared';
import { Badge, Button, Icon, Text } from '@/components/ui';
import { cn } from '@/lib/cn';
import type { Offer } from '../api';

const statusTone = {
  pending: 'warning',
  accepted: 'success',
  declined: 'danger',
  countered: 'neutral',
  withdrawn: 'neutral',
  expired: 'neutral',
  cancelled: 'neutral',
} as const;

function expiresIn(expiresAt: string, now = Date.now()): string {
  const ms = new Date(expiresAt).getTime() - now;
  const hours = Math.floor(ms / 3_600_000);
  if (hours >= 1) return `Expires in ${hours}h`;
  return `Expires in ${Math.max(1, Math.round(ms / 60_000))}m`;
}

interface OfferCardProps {
  offer: Offer;
  myRole: 'buyer' | 'seller';
  otherName: string;
  busy: boolean;
  onAction: (offer: Offer, action: OfferAction) => void;
}

export const OfferCard = memo(function OfferCard({ offer, myRole, otherName, busy, onAction }: OfferCardProps) {
  const mine = offer.made_by === myRole;
  const isExpired = new Date(offer.expires_at).getTime() <= Date.now();
  const status = offer.status === 'pending' && isExpired ? 'expired' : offer.status;
  const actions = availableOfferActions({ status: offer.status, madeBy: offer.made_by, role: myRole, isExpired });
  const isCounter = !!offer.parent_offer_id;

  return (
    <View
      className={cn('w-72 gap-3 rounded-lg border p-4', mine ? 'self-end' : 'self-start', 'border-border bg-surface')}
      accessibilityLabel={`${isCounter ? 'Counteroffer' : 'Offer'} of ${formatPHP(offer.amount_php)}, ${OFFER_STATUS_LABELS[status]}`}
    >
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center gap-2">
          <Icon name="pricetag-outline" size={18} color="primary" />
          <Text variant="label" tone="muted">
            {isCounter ? 'Counteroffer' : 'Offer'} from {mine ? 'you' : otherName}
          </Text>
        </View>
        <Badge label={OFFER_STATUS_LABELS[status]} tone={statusTone[status]} />
      </View>
      <Text variant="title">{formatPHP(offer.amount_php)}</Text>
      {status === 'pending' ? (
        <Text variant="caption" tone="muted">
          {expiresIn(offer.expires_at)}
        </Text>
      ) : null}

      {actions.length ? (
        <View className="gap-2">
          {actions.includes('accept') ? (
            <Button title="Accept" size="sm" disabled={busy} onPress={() => onAction(offer, 'accept')} />
          ) : null}
          <View className="flex-row gap-2">
            {actions.includes('counter') ? (
              <Button
                title="Counter"
                size="sm"
                variant="secondary"
                className="flex-1"
                disabled={busy}
                onPress={() => onAction(offer, 'counter')}
              />
            ) : null}
            {actions.includes('decline') ? (
              <Button
                title="Decline"
                size="sm"
                variant="secondary"
                className="flex-1"
                disabled={busy}
                onPress={() => onAction(offer, 'decline')}
              />
            ) : null}
            {actions.includes('withdraw') ? (
              <Button
                title="Withdraw"
                size="sm"
                variant="ghost"
                className="flex-1"
                disabled={busy}
                onPress={() => onAction(offer, 'withdraw')}
              />
            ) : null}
          </View>
        </View>
      ) : null}
    </View>
  );
});
