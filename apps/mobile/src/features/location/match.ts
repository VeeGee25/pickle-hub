// Matches what the phone's reverse geocoder returns (for example city "Makati",
// subregion "Metro Manila") to a PSGC city or municipality ("City of Makati", NCR).

export interface GeocodedPlace {
  city?: string | null;
  district?: string | null;
  subregion?: string | null;
  region?: string | null;
}

export interface LocationCandidate {
  id: string;
  name: string;
  province: string | null;
  region: string | null;
}

/** Lowercase, no accents or punctuation, without "City of" / "City" / "Municipality of". */
export function normalizePlace(value: string | null | undefined): string {
  if (!value) return '';
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\(.*?\)/g, ' ')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/^\s*(city|municipality) of\s+/, '')
    .replace(/\s+city\s*$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const NCR_NAMES = new Set(['metro manila', 'national capital region', 'ncr', 'manila']);

function isNcr(place: GeocodedPlace): boolean {
  return [place.subregion, place.region].some((v) => NCR_NAMES.has(normalizePlace(v)));
}

/** Names worth searching for, most specific first. */
export function placeNames(place: GeocodedPlace): string[] {
  const names = [place.city, place.district].map(normalizePlace).filter((n) => n.length >= 2);
  return [...new Set(names)];
}

/**
 * Picks the PSGC location for a geocoded place, or null when nothing matches or the
 * match is ambiguous (for example "San Jose" with no usable province).
 */
export function matchLocation<T extends LocationCandidate>(place: GeocodedPlace, candidates: T[]): T | null {
  const ncr = isNcr(place);
  const province = normalizePlace(place.subregion);
  const region = normalizePlace(place.region);

  for (const name of placeNames(place)) {
    const same = candidates.filter((c) => normalizePlace(c.name) === name);
    if (same.length === 0) continue;
    if (ncr) {
      const inNcr = same.filter((c) => c.province === null);
      if (inNcr.length === 1) return inNcr[0]!;
    }
    if (province) {
      const inProvince = same.filter((c) => normalizePlace(c.province) === province);
      if (inProvince.length === 1) return inProvince[0]!;
    }
    if (region) {
      const inRegion = same.filter((c) => normalizePlace(c.region) === region);
      if (inRegion.length === 1) return inRegion[0]!;
    }
    if (same.length === 1) return same[0]!;
  }
  return null;
}
