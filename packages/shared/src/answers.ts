/** Answers that put more than one library call together, with snake_case names. */
import { placeAt } from '@deshkit/boundaries';
import * as d from 'deshkit';
import type * as z from 'zod';
import type * as s from './schemas.ts';

const plain = <T>(value: unknown): T => d.toPlain(value) as T;
type Out<K extends z.ZodType> = z.infer<K>;

export const placeRef = (p: d.Place): Out<typeof s.PlaceRef> => ({
  id: p.id,
  level: p.level,
  name_en: p.nameEn,
  name_bn: p.nameBn,
});

const withParents = (p: d.Place): { place: Out<typeof s.Place>; parents: Out<typeof s.PlaceRef>[] } => ({
  place: plain(p),
  parents: d.parents(p.id).map(placeRef),
});

export function placeDetail(code: string): Out<typeof s.PlaceDetail> {
  const place = d.getPlace(code);
  return { ...withParents(place), child_ids: d.children(place.id).map((p) => p.id) };
}

export function searchPlaces(query: string, options: d.SearchPlacesOptions): Out<typeof s.PlaceMatch>[] {
  return d
    .searchPlaces(query, options)
    .map(({ place, match, name }) => ({ ...withParents(place), match: match as 'exact', name }));
}

/** The place a point is in and the one with the nearest centre. */
export function locate(lat: number, lon: number, level: d.Level | null): Out<typeof s.Location> {
  const nearest = d.nearestPlace(lat, lon, { level });
  const id = placeAt(lat, lon);
  const around = id === null ? [] : [d.getPlace(id), ...d.parents(id)];
  const containing = level === null ? around[0] : around.find((p) => p.level === level);
  return {
    containing: containing ? withParents(containing) : null,
    nearest: { ...withParents(nearest.place), distance_km: nearest.distanceKm },
  };
}

export function bothDates(date: string): Out<typeof s.BothDates> {
  const bangla = d.toBanglaDate(date);
  // Back again, so that `2026-12-16` and other ways to write a date give the same answer.
  const gregorian = d.fromBanglaDate(bangla.year, bangla.month, bangla.day);
  const text_en = d.formatBanglaDate(date, { lang: 'en', weekday: true });
  return {
    gregorian,
    weekday: text_en.split(',')[0] as string,
    bangla: plain(bangla),
    text_bn: d.formatBanglaDate(date, { weekday: true }),
    text_en,
    season: plain(d.season(bangla.month)),
  };
}

/** The id for any code of a place. The holiday functions know only ids, because they load no places. */
export const placeId = (code: string | null | undefined): string | null => (code ? d.getPlace(code).id : null);

type Kind = Out<typeof s.IdentifierKind>;
const VALIDATORS: Record<Exclude<Kind, 'phone'>, (value: string) => d.ValidationResult> = {
  nid: d.validateNid,
  birth_registration: d.validateBirthRegistration,
  etin: d.validateEtin,
  bin: d.validateBin,
  postcode: d.validatePostcode,
};

/** Check the form of a number of any kind. */
export function identify(kind: Kind, value: string): Out<typeof s.Identified> {
  if (kind === 'phone') {
    const { valid, reason, type, e164 } = d.parsePhone(value);
    return {
      kind,
      valid,
      normalized: e164,
      reason,
      notes: type === 'mobile' ? ['operator_may_differ'] : [],
    };
  }
  return { kind, ...VALIDATORS[kind](value) };
}
