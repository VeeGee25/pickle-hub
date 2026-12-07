import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ProfileSetupInput } from '@picklehub/shared';
import { useAuth } from '@/features/auth/AuthProvider';
import { fetchLocation, fetchProfile, searchLocations, updateProfile } from './api';

export const profileKeys = {
  me: (userId: string) => ['me', 'profile', userId] as const,
  location: (id: string) => ['public', 'location', id] as const,
  locationSearch: (term: string) => ['public', 'locations', term] as const,
};

export function useMyProfile() {
  const { userId } = useAuth();
  return useQuery({
    queryKey: profileKeys.me(userId ?? 'anonymous'),
    queryFn: () => fetchProfile(userId!),
    enabled: !!userId,
  });
}

export function useUpdateMyProfile() {
  const { userId } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: ProfileSetupInput) => updateProfile(userId!, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: profileKeys.me(userId!) }),
  });
}

export function useLocationSearch(term: string) {
  return useQuery({
    queryKey: profileKeys.locationSearch(term.trim().toLowerCase()),
    queryFn: ({ signal }) => searchLocations(term, signal),
    staleTime: 60 * 60_000, // reference data changes rarely
    placeholderData: (prev) => prev,
  });
}

export function useLocation(id: string | null | undefined) {
  return useQuery({
    queryKey: profileKeys.location(id ?? ''),
    queryFn: () => fetchLocation(id!),
    enabled: !!id,
    staleTime: Infinity,
  });
}
