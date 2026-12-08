import * as ExpoLocation from 'expo-location';
import { supabase } from '@/lib/supabase';
import type { Location } from '@/features/profile/api';
import { matchLocation, placeNames } from './match';

export type DetectResult =
  | { status: 'found'; location: Location }
  | { status: 'denied'; canAskAgain: boolean }
  | { status: 'services-off' }
  | { status: 'not-matched'; place: string | null };

async function candidatesFor(name: string): Promise<Location[]> {
  // `name` is normalised (accents folded), so let each "n" also match "ñ" (Las Piñas).
  const pattern = name.replace(/[\\%_]/g, (c) => `\\${c}`).replace(/n/g, '_');
  const { data, error } = await supabase.from('locations').select('*').ilike('name', `%${pattern}%`).limit(200);
  if (error) throw error;
  return data;
}

/**
 * Asks for location permission (if needed), reads an approximate position, and turns it
 * into a PSGC city or municipality. The coordinates stay on the device: only the
 * resulting city is used. Reverse geocoding is done by the phone's operating system.
 */
export async function detectLocation(): Promise<DetectResult> {
  const permission = await ExpoLocation.requestForegroundPermissionsAsync();
  if (permission.status !== ExpoLocation.PermissionStatus.GRANTED) {
    return { status: 'denied', canAskAgain: permission.canAskAgain };
  }
  if (!(await ExpoLocation.hasServicesEnabledAsync())) return { status: 'services-off' };

  const position =
    (await ExpoLocation.getLastKnownPositionAsync({ maxAge: 30 * 60_000 })) ??
    (await ExpoLocation.getCurrentPositionAsync({ accuracy: ExpoLocation.Accuracy.Low }));
  const places = await ExpoLocation.reverseGeocodeAsync({
    latitude: position.coords.latitude,
    longitude: position.coords.longitude,
  });

  for (const place of places) {
    for (const name of placeNames(place)) {
      const match = matchLocation(place, await candidatesFor(name));
      if (match) return { status: 'found', location: match };
    }
  }
  const first = places[0];
  return { status: 'not-matched', place: first ? (first.city ?? first.district ?? first.subregion ?? null) : null };
}
