import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ProfileSetupInput } from '@picklehub/shared';
import { useAuth } from '@/features/auth/AuthProvider';
import { fetchUserListings } from '@/features/listings/api';
import {
  fetchLocation,
  fetchProfile,
  fetchPublicProfile,
  removeAvatar,
  searchLocations,
  setAvatar,
  updateProfile,
} from './api';

export const profileKeys = {
  me: (userId: string) => ['me', 'profile', userId] as const,
  location: (id: string) => ['public', 'location', id] as const,
  locationSearch: (term: string) => ['public', 'locations', term] as const,
  public: (id: string) => ['public', 'user', id] as const,
  listings: (id: string) => ['public', 'user-listings', id] as const,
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
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: profileKeys.me(userId!) });
      void qc.invalidateQueries({ queryKey: profileKeys.public(userId!) });
    },
  });
}

/** Sets (uri) or removes (null) the signed-in user's avatar. */
export function useUpdateAvatar() {
  const { userId } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ uri, previousPath }: { uri: string | null; previousPath: string | null }) => {
      if (uri) await setAvatar(userId!, uri, previousPath);
      else await removeAvatar(userId!, previousPath);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: profileKeys.me(userId!) });
      void qc.invalidateQueries({ queryKey: profileKeys.public(userId!) });
    },
  });
}

export function usePublicProfile(id: string | undefined) {
  return useQuery({ queryKey: profileKeys.public(id ?? ''), queryFn: () => fetchPublicProfile(id!), enabled: !!id });
}

export function useUserListings(id: string | undefined) {
  return useQuery({ queryKey: profileKeys.listings(id ?? ''), queryFn: () => fetchUserListings(id!), enabled: !!id });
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
