import type { ReviewInput } from '@picklehub/shared';
import type { Tables } from '@picklehub/shared/database';
import { supabase } from '@/lib/supabase';

export type ReviewRow = Tables<'reviews'>;
export interface Review extends ReviewRow {
  reviewer: { id: string; username: string | null; display_name: string | null; avatar_path: string | null } | null;
}

export async function fetchUserReviews(userId: string, limit = 50): Promise<Review[]> {
  const { data, error } = await supabase
    .from('reviews')
    .select('*, reviewer:profiles!reviews_reviewer_id_fkey(id, username, display_name, avatar_path)')
    .eq('reviewee_id', userId)
    .eq('status', 'published')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data as Review[];
}

/** The caller's own review of a deal, if any. */
export async function fetchMyDealReview(transactionId: string, userId: string): Promise<ReviewRow | null> {
  const { data, error } = await supabase
    .from('reviews')
    .select('*')
    .eq('transaction_id', transactionId)
    .eq('reviewer_id', userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function submitReview(transactionId: string, input: ReviewInput): Promise<ReviewRow> {
  const { data, error } = await supabase.rpc('submit_review', {
    _transaction_id: transactionId,
    _rating: input.rating,
    _comment: input.comment || undefined,
  });
  if (error) throw error;
  return data;
}
