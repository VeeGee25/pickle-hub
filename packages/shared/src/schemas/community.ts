import { z } from 'zod';
import { LIMITS, REPORT_REASONS } from '../constants';

export const reviewSchema = z.object({
  rating: z.number({ error: 'Choose a star rating' }).int().min(1, 'Choose a star rating').max(5),
  comment: z
    .string()
    .trim()
    .max(LIMITS.reviewCommentMax, `Reviews can be up to ${LIMITS.reviewCommentMax} characters`)
    .optional(),
});
export type ReviewInput = z.infer<typeof reviewSchema>;

export const REPORT_TARGETS = ['listing', 'user', 'conversation', 'review'] as const;
export type ReportTarget = (typeof REPORT_TARGETS)[number];

export const reportSchema = z
  .object({
    reason: z.enum(REPORT_REASONS, { error: 'Choose a reason' }),
    details: z.string().trim().max(LIMITS.reportDetailsMax, `Up to ${LIMITS.reportDetailsMax} characters`).optional(),
  })
  .refine((v) => v.reason !== 'other' || (v.details?.length ?? 0) >= 10, {
    path: ['details'],
    message: 'Describe the problem in at least 10 characters',
  });
export type ReportInput = z.infer<typeof reportSchema>;

export const deleteAccountSchema = z.object({
  password: z.string().min(1, 'Enter your password'),
  confirm: z.literal('DELETE', { error: 'Type DELETE to confirm' }),
});
export type DeleteAccountInput = z.infer<typeof deleteAccountSchema>;

/** Days after completion during which either party can review a deal (matches submit_review). */
export const REVIEW_WINDOW_DAYS = 30;

/** Whether a completed deal can still be reviewed. */
export function canReviewDeal(completedAt: string | null, now: Date = new Date()): boolean {
  if (!completedAt) return false;
  return now.getTime() - new Date(completedAt).getTime() <= REVIEW_WINDOW_DAYS * 86_400_000;
}
