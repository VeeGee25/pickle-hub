import type { Tables, TablesUpdate } from '@picklehub/shared/database';
import { supabase } from '@/lib/supabase';

export type AppNotification = Tables<'notifications'>;
export type NotificationPreferences = Tables<'notification_preferences'>;
export type PreferenceKey = keyof Pick<NotificationPreferences, 'messages' | 'offers' | 'transactions' | 'reviews'>;

/** Chat messages live in the Inbox, so the notification center skips them. */
export async function fetchNotifications(): Promise<AppNotification[]> {
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .neq('category', 'messages')
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  return data;
}

export async function markNotificationsRead(ids?: string[]): Promise<void> {
  const { error } = await supabase.rpc('mark_notifications_read', { _ids: ids });
  if (error) throw error;
}

export async function fetchPreferences(): Promise<NotificationPreferences | null> {
  const { data, error } = await supabase.from('notification_preferences').select('*').maybeSingle();
  if (error) throw error;
  return data;
}

export async function updatePreferences(
  userId: string,
  patch: Pick<TablesUpdate<'notification_preferences'>, PreferenceKey>,
): Promise<void> {
  const { error } = await supabase.from('notification_preferences').update(patch).eq('user_id', userId);
  if (error) throw error;
}

export async function registerPushToken(token: string, platform: 'ios' | 'android'): Promise<void> {
  const { error } = await supabase.rpc('register_push_token', { _token: token, _platform: platform });
  if (error) throw error;
}

export async function unregisterPushToken(token: string): Promise<void> {
  const { error } = await supabase.rpc('unregister_push_token', { _token: token });
  if (error) throw error;
}
