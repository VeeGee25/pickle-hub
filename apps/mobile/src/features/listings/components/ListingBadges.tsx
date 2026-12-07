import { CONDITION_LABELS, LISTING_STATUS_LABELS } from '@picklehub/shared';
import { Badge } from '@/components/ui';
import type { ListingCard, ListingStatus } from '../types';

const STATUS_TONE: Record<ListingStatus, 'neutral' | 'warning' | 'danger' | 'success' | 'accent'> = {
  draft: 'neutral',
  active: 'success',
  reserved: 'warning',
  sold: 'danger',
  archived: 'neutral',
  removed: 'danger',
};

export function StatusBadge({ status }: { status: ListingStatus }) {
  return <Badge label={LISTING_STATUS_LABELS[status]} tone={STATUS_TONE[status]} />;
}

export function ConditionBadge({ condition }: { condition: ListingCard['condition'] }) {
  return <Badge label={CONDITION_LABELS[condition]} tone={condition === 'brand_new' ? 'accent' : 'neutral'} />;
}
