import type { ProfileSetupInput } from '@picklehub/shared';
import type { Tables } from '@picklehub/shared/database';
import { File } from 'expo-file-system';
import { supabase } from '@/lib/supabase';
import { uuidv4 } from '@/lib/uuid';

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

export interface PublicProfile {
  id: string;
  username: string | null;
  display_name: string | null;
  bio: string | null;
  avatar_path: string | null;
  status: Profile['status'];
  rating_avg: number;
  rating_count: number;
  created_at: string;
  location: { name: string; province: string | null } | null;
}

export async function fetchPublicProfile(id: string): Promise<PublicProfile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select(
      'id, username, display_name, bio, avatar_path, status, rating_avg, rating_count, created_at, location:locations(name, province)',
    )
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return data as PublicProfile | null;
}

/** Uploads a prepared JPEG as the new avatar, then removes the previous file. */
export async function setAvatar(userId: string, localUri: string, previousPath: string | null): Promise<string> {
  const path = `${userId}/${uuidv4()}.jpg`;
  const bytes = await new File(localUri).arrayBuffer();
  const { error: uploadError } = await supabase.storage
    .from('avatars')
    .upload(path, bytes, { contentType: 'image/jpeg', upsert: false });
  if (uploadError) throw uploadError;

  const { error } = await supabase.from('profiles').update({ avatar_path: path }).eq('id', userId);
  if (error) {
    await supabase.storage.from('avatars').remove([path]);
    throw error;
  }
  if (previousPath) await supabase.storage.from('avatars').remove([previousPath]); // best effort
  return path;
}

export async function removeAvatar(userId: string, previousPath: string | null): Promise<void> {
  const { error } = await supabase.from('profiles').update({ avatar_path: null }).eq('id', userId);
  if (error) throw error;
  if (previousPath) await supabase.storage.from('avatars').remove([previousPath]);
}
