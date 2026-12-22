import { DeshkitError } from '../errors.ts';
import { oneOf, text, whole } from '../options.ts';
import { type MatchKind, matchNames, type NameKeys, nameKeys, queryKeys } from '../search.ts';
import { readTable } from '../table.ts';
import { clean } from '../text/index.ts';

export type Level = 'division' | 'district' | 'city_corporation' | 'upazila' | 'union';
export const LEVELS: readonly Level[] = ['division', 'district', 'city_corporation', 'upazila', 'union'];

export interface Alias {
  name: string;
  lang: 'en' | 'bn';
  kind: 'former' | 'alternative' | 'short' | 'misspelling';
}

export interface Place {
  /** Deshkit's own id, such as `ds-2019`. It never changes. */
  id: string;
  /** Code of the Bangladesh Bureau of Statistics. */
  bbsCode: string | null;
  /** ISO 3166-2 code, for divisions and districts. */
  isoCode: string | null;
  level: Level;
  nameEn: string;
  nameBn: string;
  aliases: readonly Alias[];
  parentId: string | null;
  /** Centre point. A few unions have none. */
  lat: number | null;
  lon: number | null;
  areaSqkm: number | null;
  website: string | null;
  validFrom: string | null;
  validTo: string | null;
  /** Set when the unit no longer exists, such as a union that a city corporation took over. */
  replacedBy: string | null;
}

export interface PlaceMatch {
  place: Place;
  /** The place above it, then the one above that. */
  parents: Place[];
  match: MatchKind;
  /** The name that matched, in the spelling Deshkit has. */
  name: string;
}

export interface NearestPlace {
  place: Place;
  parents: Place[];
  distanceKm: number;
}

export interface Index {
  places: Place[];
  byId: Map<string, Place>;
  byCode: Map<string, Place>;
  children: Map<string, Place[]>;
  names?: NameKeys<Place>[];
}

const isCurrent = (p: Place): boolean => p.validTo === null && p.replacedBy === null;

type Row = Omit<Place, 'aliases'>;

export function buildIndex(tables: unknown[], aliases: unknown): Index {
  const names = new Map<string, Alias[]>();
  for (const { id, ...alias } of readTable<Alias & { id: string }>(aliases)) {
    names.set(id, [...(names.get(id) ?? []), Object.freeze(alias)]);
  }
  const places = tables
    .flatMap((t) => readTable<Partial<Row> & Omit<Row, 'isoCode' | 'level' | 'areaSqkm'>>(t))
    .map(
      (row): Place =>
        Object.freeze({
          id: row.id,
          bbsCode: row.bbsCode,
          isoCode: row.isoCode ?? null,
          level: row.level ?? 'union',
          nameEn: row.nameEn,
          nameBn: row.nameBn,
          aliases: Object.freeze(names.get(row.id) ?? []),
          parentId: row.parentId,
          lat: row.lat,
          lon: row.lon,
          areaSqkm: row.areaSqkm ?? null,
          website: row.website,
          validFrom: row.validFrom,
          validTo: row.validTo,
          replacedBy: row.replacedBy,
        }),
    );
  const index: Index = { places, byId: new Map(), byCode: new Map(), children: new Map() };
  for (const place of places) {
    index.byId.set(place.id, place);
    if (place.bbsCode) index.byCode.set(place.bbsCode, place);
    if (place.isoCode) index.byCode.set(place.isoCode, place);
    if (place.parentId) index.children.set(place.parentId, [...(index.children.get(place.parentId) ?? []), place]);
  }
  return index;
}

export function getPlace(index: Index, code: string): Place {
  const key = clean(text('code', code));
  const found = index.byId.get(key.toLowerCase()) ?? index.byCode.get(key.toUpperCase());
  if (!found) {
    const hint = key.toLowerCase().startsWith('un-') ? '; unions are in deshkit and deshkit/geo/full' : '';
    throw new DeshkitError('not_found', `no place has the id or code given${hint}`);
  }
  return found;
}

export function listPlaces(index: Index, level: Level, includeFormer = false): Place[] {
  oneOf('level', level, LEVELS);
  return index.places.filter((p) => p.level === level && (includeFormer || isCurrent(p)));
}

export function children(index: Index, id: string, level: Level | null = null): Place[] {
  const own = (index.children.get(getPlace(index, id).id) ?? []).filter(isCurrent);
  if (level === null) return own;
  oneOf('level', level, LEVELS);
  return own.flatMap((p) => (p.level === level ? [p] : children(index, p.id, level)));
}

export function parents(index: Index, id: string): Place[] {
  const out: Place[] = [];
  let above = getPlace(index, id).parentId;
  while (above) {
    const place = getPlace(index, above);
    out.push(place);
    above = place.parentId;
  }
  return out;
}

export interface SearchPlacesOptions {
  level?: Level | null;
  /** Only places inside this one. */
  withinId?: string | null;
  /** 1 to 100. */
  limit?: number;
}

export function searchPlaces(index: Index, query: string, options: SearchPlacesOptions = {}): PlaceMatch[] {
  const { level = null, withinId = null, limit = 10 } = options;
  if (level !== null) oneOf('level', level, LEVELS);
  whole('limit', limit, 1, 100);
  const keys = queryKeys(query);
  const inside = withinId === null ? null : getPlace(index, withinId).id;
  index.names ??= index.places
    .filter(isCurrent)
    .map((p) => nameKeys(p, [p.nameEn, p.nameBn], [...p.aliases.map((a) => a.name)]));
  let wanted = index.names;
  if (level !== null) wanted = wanted.filter(({ item }) => item.level === level);
  if (inside !== null) wanted = wanted.filter(({ item }) => parents(index, item.id).some((p) => p.id === inside));
  return matchNames(wanted, keys, limit, (p) => LEVELS.indexOf(p.level)).map(({ item, match, name }) => ({
    place: item,
    parents: parents(index, item.id),
    match,
    name,
  }));
}

const EARTH_KM = 6371.0088;
const rad = (degrees: number): number => (degrees * Math.PI) / 180;

export function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const a =
    Math.sin(rad(lat2 - lat1) / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.sqrt(a));
}

export function nearestPlace(index: Index, lat: number, lon: number, level: Level | null = null): NearestPlace {
  if (level !== null) oneOf('level', level, LEVELS);
  // A box around Bangladesh, with a little room for the coast and the border.
  if (!(lat >= 20.3 && lat <= 26.9 && lon >= 87.8 && lon <= 92.9)) {
    throw new DeshkitError('out_of_range', 'the point is not in Bangladesh');
  }
  let best: { place: Place; km: number } | undefined;
  // Cities are not in an upazila, so upazilas and city corporations together cover the country.
  const levels: Level[] = level === null ? ['upazila', 'city_corporation'] : [level];
  for (const place of levels.flatMap((l) => listPlaces(index, l))) {
    if (place.lat === null || place.lon === null) continue;
    const km = distanceKm(lat, lon, place.lat, place.lon);
    if (!best || km < best.km) best = { place, km };
  }
  if (!best) throw new DeshkitError('not_found', 'no place of that level is loaded; unions are in deshkit/geo/full');
  const { place, km } = best;
  return { place, parents: parents(index, place.id), distanceKm: Math.floor(km * 10 + 0.5) / 10 };
}
