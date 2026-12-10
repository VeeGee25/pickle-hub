export type ReportTargetIds = {
  listing_id: string | null;
  reported_user_id: string | null;
  conversation_id: string | null;
  review_id: string | null;
};

export type ReportTargetType = 'listing' | 'user' | 'conversation' | 'review';

const LABELS: Record<ReportTargetType, string> = {
  listing: 'Listing',
  user: 'User',
  conversation: 'Chat',
  review: 'Review',
};

/** Which kind of thing a report is about (the database guarantees exactly one target). */
export function reportTargetType(r: ReportTargetIds): { type: ReportTargetType; id: string; label: string } {
  const type: ReportTargetType = r.listing_id
    ? 'listing'
    : r.reported_user_id
      ? 'user'
      : r.conversation_id
        ? 'conversation'
        : 'review';
  const id = r.listing_id ?? r.reported_user_id ?? r.conversation_id ?? r.review_id ?? '';
  return { type, id, label: LABELS[type] };
}
