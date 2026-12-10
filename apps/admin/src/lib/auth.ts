import 'server-only';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import { createClient } from './supabase/server';

export type AdminUser = { id: string; email: string; name: string };

/**
 * The authorization check for every dashboard page and action. The proxy only
 * makes an optimistic cookie check; this verifies the session with Supabase
 * Auth and asks the database whether the user is an admin.
 */
export const requireAdmin = cache(async (): Promise<AdminUser> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: isAdmin, error } = await supabase.rpc('is_admin');
  if (error) throw new Error(`Could not check admin access: ${error.message}`);
  if (!isAdmin) redirect('/login?error=not-admin');

  const { data: profile } = await supabase
    .from('profiles')
    .select('display_name, username')
    .eq('id', user.id)
    .maybeSingle();

  return {
    id: user.id,
    email: user.email ?? '',
    name: profile?.display_name ?? (profile?.username ? `@${profile.username}` : (user.email ?? 'Admin')),
  };
});
