import { useQuery } from '@tanstack/react-query';
import { fetchCategories } from './api';

export const catalogKeys = {
  categories: ['public', 'categories'] as const,
};

export function useCategories() {
  return useQuery({ queryKey: catalogKeys.categories, queryFn: fetchCategories, staleTime: 30 * 60_000 });
}
