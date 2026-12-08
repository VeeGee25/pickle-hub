import { matchLocation, normalizePlace, placeNames, type LocationCandidate } from '../match';

const loc = (id: string, name: string, province: string | null, region: string): LocationCandidate => ({
  id,
  name,
  province,
  region,
});

const MAKATI = loc('makati', 'City of Makati', null, 'NCR');
const QC = loc('qc', 'Quezon City', null, 'NCR');
const QUEZON_BUKIDNON = loc('quezon-bukidnon', 'Quezon', 'Bukidnon', 'Northern Mindanao');
const BACOOR = loc('bacoor', 'City of Bacoor', 'Cavite', 'CALABARZON');
const SAN_JOSE_BATANGAS = loc('sj-batangas', 'San Jose', 'Batangas', 'CALABARZON');
const SAN_JOSE_DINAGAT = loc('sj-dinagat', 'San Jose', 'Dinagat Islands', 'Caraga');
const LAS_PINAS = loc('las-pinas', 'City of Las Piñas', null, 'NCR');

describe('normalizePlace', () => {
  it('drops "City of", "City", case and punctuation', () => {
    expect(normalizePlace('City of Makati')).toBe('makati');
    expect(normalizePlace('Makati City')).toBe('makati');
    expect(normalizePlace('Quezon City')).toBe('quezon');
    expect(normalizePlace('  Taytay ')).toBe('taytay');
    expect(normalizePlace('Science City of Muñoz')).toBe('science city of munoz');
    expect(normalizePlace(null)).toBe('');
  });

  it('folds accents, so Piñas and Pinas match', () => {
    expect(normalizePlace('Las Pinas')).toBe(normalizePlace('City of Las Piñas'));
  });
});

describe('placeNames', () => {
  it('returns city then district, without duplicates or empties', () => {
    expect(placeNames({ city: 'Makati', district: 'Makati City' })).toEqual(['makati']);
    expect(placeNames({ city: null, district: 'Bacoor' })).toEqual(['bacoor']);
    expect(placeNames({})).toEqual([]);
  });
});

describe('matchLocation', () => {
  it('matches a Metro Manila city written differently', () => {
    expect(matchLocation({ city: 'Makati', subregion: 'Metro Manila' }, [MAKATI])).toBe(MAKATI);
    expect(matchLocation({ city: 'Makati City', region: 'National Capital Region' }, [MAKATI])).toBe(MAKATI);
  });

  it('prefers the NCR city over a same-named town elsewhere', () => {
    expect(matchLocation({ city: 'Quezon City', subregion: 'Metro Manila' }, [QUEZON_BUKIDNON, QC])).toBe(QC);
  });

  it('uses the province to choose between same-named towns', () => {
    expect(matchLocation({ city: 'San Jose', subregion: 'Batangas' }, [SAN_JOSE_DINAGAT, SAN_JOSE_BATANGAS])).toBe(
      SAN_JOSE_BATANGAS,
    );
  });

  it('returns null when same-named towns cannot be told apart', () => {
    expect(matchLocation({ city: 'San Jose' }, [SAN_JOSE_DINAGAT, SAN_JOSE_BATANGAS])).toBeNull();
  });

  it('matches a provincial city and accented names', () => {
    expect(matchLocation({ city: 'Bacoor', subregion: 'Cavite' }, [BACOOR])).toBe(BACOOR);
    expect(matchLocation({ city: 'Las Piñas', subregion: 'Metro Manila' }, [LAS_PINAS])).toBe(LAS_PINAS);
  });

  it('falls back to the district when the city does not match', () => {
    expect(matchLocation({ city: 'Ayala Alabang', district: 'Muntinlupa' }, [MAKATI])).toBeNull();
    expect(matchLocation({ city: 'Unknown', district: 'Makati' }, [MAKATI])).toBe(MAKATI);
  });

  it('returns null when nothing matches', () => {
    expect(matchLocation({ city: 'Springfield' }, [MAKATI, QC])).toBeNull();
  });
});
