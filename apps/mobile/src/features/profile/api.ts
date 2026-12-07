import type { ProfileSetupInput } from '@picklehub/shared';
import type { Tables } from '@picklehub/shared/database';
import { supabase } from '@/lib/supabase';

export type Profile = Tables<'profiles'>;
export type Location = Tables<'locations'>;

export async function fetchProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
  if (error) throw error;
  return data;
}

export async function updateProfile(userId: string, input: ProfileSetupInput): Promise<void> {
  const { error } = await supabase
    .from('profiles')
    .update({
      username: input.username,
      display_name: input.displayName,
      location_id: input.locationId,
      bio: input.bio ?? null,
    })
    .eq('id', userId);
  if (error) throw error;
}

export async function isUsernameAvailable(username: string, signal?: AbortSignal): Promise<boolean> {
  const query = supabase.rpc('is_username_available', { _username: username });
  const { data, error } = await (signal ? query.abortSignal(signal) : query);
  if (error) throw error;
  return data;
}

export async function searchLocations(term: string, signal?: AbortSignal): Promise<Location[]> {
  const trimmed = term.trim();
  let query = supabase.from('locations').select('*').order('name').limit(25);
  if (trimmed.length > 0) {
    // Escape LIKE wildcards so user input is matched literally.
    const escaped = trimmed.replace(/[\\%_]/g, (c) => `\\${c}`);
    query = query.ilike('name', `%${escaped}%`);
  }
  const { data, error } = await (signal ? query.abortSignal(signal) : query);
  if (error) throw error;
  return data;
}

export async function fetchLocation(id: string): Promise<Location | null> {
  const { data, error } = await supabase.from('locations').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return data;
}
