/** Domain constants shared by the mobile app, admin dashboard and tests.
 *  Values MUST match the Postgres enums in supabase/migrations. */

export const LISTING_CONDITIONS = ['brand_new', 'like_new', 'good', 'fair', 'heavily_used'] as const;
export type ListingCondition = (typeof LISTING_CONDITIONS)[number];
export const CONDITION_LABELS: Record<ListingCondition, string> = {
  brand_new: 'Brand New',
  like_new: 'Like New',
  good: 'Good',
  fair: 'Fair',
  heavily_used: 'Heavily Used',
};

export const LISTING_STATUSES = ['draft', 'active', 'reserved', 'sold', 'archived', 'removed'] as const;
export type ListingStatus = (typeof LISTING_STATUSES)[number];
export const LISTING_STATUS_LABELS: Record<ListingStatus, string> = {
  draft: 'Draft',
  active: 'Active',
  reserved: 'Reserved',
  sold: 'Sold',
  archived: 'Archived',
  removed: 'Removed by Administrator',
};

export const DELIVERY_OPTIONS = ['meetup', 'pickup', 'courier'] as const;
export type DeliveryOption = (typeof DELIVERY_OPTIONS)[number];
export const DELIVERY_OPTION_LABELS: Record<DeliveryOption, string> = {
  meetup: 'Personal meetup',
  pickup: 'Local pickup',
  courier: 'Courier delivery',
};

export const OFFER_STATUSES = [
  'pending',
  'accepted',
  'declined',
  'countered',
  'withdrawn',
  'expired',
  'cancelled',
] as const;
export type OfferStatus = (typeof OFFER_STATUSES)[number];
export const OFFER_STATUS_LABELS: Record<OfferStatus, string> = {
  pending: 'Pending',
  accepted: 'Accepted',
  declined: 'Declined',
  countered: 'Countered',
  withdrawn: 'Withdrawn',
  expired: 'Expired',
  cancelled: 'Cancelled',
};

export const TRANSACTION_STATUSES = ['reserved', 'arrangement_pending', 'completed', 'cancelled', 'disputed'] as const;
export type TransactionStatus = (typeof TRANSACTION_STATUSES)[number];
export const TRANSACTION_STATUS_LABELS: Record<TransactionStatus, string> = {
  reserved: 'Reserved',
  arrangement_pending: 'Arrangement Pending',
  completed: 'Completed',
  cancelled: 'Cancelled',
  disputed: 'Disputed',
};

export const TRANSACTION_METHODS = ['meetup', 'pickup', 'courier', 'direct'] as const;
export type TransactionMethod = (typeof TRANSACTION_METHODS)[number];
export const TRANSACTION_METHOD_LABELS: Record<TransactionMethod, string> = {
  meetup: 'Personal meetup',
  pickup: 'Pickup at seller',
  courier: 'Courier delivery',
  direct: 'Other arrangement',
};

export const REPORT_REASONS = [
  'counterfeit',
  'prohibited_item',
  'scam',
  'harassment',
  'spam',
  'inappropriate',
  'other',
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];
export const REPORT_REASON_LABELS: Record<ReportReason, string> = {
  counterfeit: 'Counterfeit product',
  prohibited_item: 'Prohibited item',
  scam: 'Scam or fraud',
  harassment: 'Harassment or abuse',
  spam: 'Spam',
  inappropriate: 'Inappropriate content',
  other: 'Something else',
};

export const LIMITS = {
  priceMin: 1,
  priceMax: 1_000_000,
  titleMin: 5,
  titleMax: 80,
  descriptionMax: 2000,
  imagesMax: 10,
  imageMaxBytes: 5 * 1024 * 1024,
  avatarMaxBytes: 2 * 1024 * 1024,
  imageMaxDimension: 1600,
  messageMax: 2000,
  bioMax: 300,
  reviewCommentMax: 1000,
  reportDetailsMax: 1000,
} as const;

export const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export const OFFER_TTL_HOURS = 48;
