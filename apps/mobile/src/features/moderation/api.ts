import type { ReportInput, ReportTarget } from '@picklehub/shared';
import { supabase } from '@/lib/supabase';

export async function submitReport(target: ReportTarget, targetId: string, input: ReportInput): Promise<void> {
  const { error } = await supabase.rpc('submit_report', {
    _target_type: target,
    _target_id: targetId,
    _reason: input.reason,
    _details: input.details || undefined,
  });
  if (error) throw error;
}

export interface BlockStatus {
  blocked: boolean;
  blockedByMe: boolean;
}

export async function fetchBlockStatus(userId: string): Promise<BlockStatus> {
  const { data, error } = await supabase.rpc('block_status', { _user_id: userId }).single();
  if (error) throw error;
  return { blocked: data.blocked, blockedByMe: data.blocked_by_me };
}

export async function blockUser(userId: string): Promise<void> {
  const { error } = await supabase.rpc('block_user', { _user_id: userId });
  if (error) throw error;
}

export async function unblockUser(userId: string): Promise<void> {
  const { error } = await supabase.rpc('unblock_user', { _user_id: userId });
  if (error) throw error;
}

export interface BlockedUser {
  created_at: string;
  blocked: { id: string; username: string | null; display_name: string | null; avatar_path: string | null } | null;
}

export async function fetchBlockedUsers(): Promise<BlockedUser[]> {
  const { data, error } = await supabase
    .from('blocked_users')
    .select('created_at, blocked:profiles!blocked_users_blocked_id_fkey(id, username, display_name, avatar_path)')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data as BlockedUser[];
}
