/** Every place, with the 4,500 unions. Adds about 150 KB (compressed) to `deshkit/geo`. */
import aliases from '../data/aliases.json' with { type: 'json' };
import places from '../data/places.json' with { type: 'json' };
import unions from '../data/unions.json' with { type: 'json' };
import { lazy } from '../table.ts';
import type { Level, NearestPlace, Place, PlaceMatch, SearchPlacesOptions } from './engine.ts';
import * as engine from './engine.ts';

const index: () => engine.Index = /* @__PURE__ */ lazy(() => engine.buildIndex([places, unions], aliases));

export type { Alias, Level, NearestPlace, Place, PlaceMatch, SearchPlacesOptions } from './engine.ts';

/** Find a place by its Deshkit id, BBS code or ISO 3166-2 code: `ds-2019`, `2019` or `BD-08`. */
export function getPlace(code: string): Place {
  return engine.getPlace(index(), code);
}

/** Every current place of one level. With `includeFormer` also those that no longer exist. */
export function listPlaces(level: Level, options: { includeFormer?: boolean } = {}): Place[] {
  return engine.listPlaces(index(), level, options.includeFormer);
}

/** The places directly below, or all of one level below when `level` is given. */
export function children(id: string, options: { level?: Level | null } = {}): Place[] {
  return engine.children(index(), id, options.level);
}

/** The places above, nearest first. */
export function parents(id: string): Place[] {
  return engine.parents(index(), id);
}

/** Search by name in Bangla or English. Former names, other spellings and small mistakes are found too. */
export function searchPlaces(query: string, options: SearchPlacesOptions = {}): PlaceMatch[] {
  return engine.searchPlaces(index(), query, options);
}

/**
 * The upazila or city corporation whose centre point is nearest, or the nearest place of `level`. Near a border this can be the neighbour of the place the point is in; use
 * the boundaries when that matters.
 */
export function nearestPlace(lat: number, lon: number, options: { level?: Level | null } = {}): NearestPlace {
  return engine.nearestPlace(index(), lat, lon, options.level);
}
