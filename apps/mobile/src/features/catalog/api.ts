import type { Tables } from '@picklehub/shared/database';
import { supabase } from '@/lib/supabase';

export type Category = Tables<'categories'>;

export async function fetchCategories(): Promise<Category[]> {
  const { data, error } = await supabase.from('categories').select('*').eq('is_active', true).order('sort_order');
  if (error) throw error;
  return data;
}
