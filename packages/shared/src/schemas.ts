/** The shape of every answer, with the snake_case names of the release files. */
import * as z from 'zod';

export const Level = z.enum(['division', 'district', 'city_corporation', 'upazila', 'union']);
export const HolidayCategory = z.enum(['general', 'executive_order', 'optional', 'bank', 'special']);
export const OfficeKind = z.enum(['government', 'bank']);
export const Lang = z.enum(['en', 'bn']);
export const NumberSystem = z.enum(['south_asian', 'international']);
export const IdentifierKind = z.enum(['phone', 'nid', 'birth_registration', 'etin', 'bin', 'postcode']);

const code = z.string().max(40);
const date = z.string().regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/);
const MatchKind = z
  .enum(['exact', 'alias', 'prefix', 'fuzzy'])
  .describe('How the name matched: official name, another known name, the start of a word, or a close spelling');

export const Place = z.strictObject({
  id: z.string().describe("Deshkit's own id, such as ds-2019. It never changes."),
  bbs_code: z.string().nullable().describe('Code of the Bangladesh Bureau of Statistics'),
  iso_code: z.string().nullable().describe('ISO 3166-2 code, for divisions and districts'),
  level: Level,
  name_en: z.string(),
  name_bn: z.string(),
  aliases: z.array(
    z.strictObject({ name: z.string(), lang: Lang, kind: z.enum(['former', 'alternative', 'short', 'misspelling']) }),
  ),
  parent_id: z.string().nullable(),
  lat: z.number().nullable().describe('Centre point'),
  lon: z.number().nullable(),
  area_sqkm: z.number().nullable(),
  website: z.string().nullable(),
  valid_from: date.nullable(),
  valid_to: date.nullable(),
  replaced_by: z.string().nullable().describe('Set when the unit no longer exists'),
});

export const PlaceRef = z.strictObject({ id: z.string(), level: Level, name_en: z.string(), name_bn: z.string() });

export const PlaceDetail = z.strictObject({
  place: Place,
  parents: z.array(PlaceRef).describe('The place above it, then the one above that'),
  child_ids: z.array(z.string()).describe('The current places directly below'),
});

export const PlaceMatch = z.strictObject({
  place: Place,
  parents: z.array(PlaceRef),
  match: MatchKind,
  name: z.string(),
});

export const Location = z.strictObject({
  containing: z
    .strictObject({ place: Place, parents: z.array(PlaceRef) })
    .nullable()
    .describe('The place whose boundary the point is in, right to about 300 m. Null for unions and on some water.'),
  nearest: z
    .strictObject({ place: Place, parents: z.array(PlaceRef), distance_km: z.number() })
    .describe('The place whose centre is nearest. Near a border it can be the neighbour.'),
});

export const PostOffice = z.strictObject({
  postcode: z.string(),
  name_en: z.string(),
  thana: z.string().describe('Postal thana. It is a postal area, not always an upazila.'),
  district_id: z.string(),
  upazila_id: z.string().nullable(),
  city_corporation_id: z.string().nullable(),
  link_method: z.enum(['thana_name', 'metro_thana', 'coordinates', 'manual', 'district']),
  lat: z.number(),
  lon: z.number(),
});

export const Postcode = z.strictObject({ postcode: z.string(), post_offices: z.array(PostOffice) });

export const PostOfficeMatch = z.strictObject({ post_office: PostOffice, match: MatchKind, name: z.string() });

export const Holiday = z.strictObject({
  date,
  key: z.string().describe('The same for a holiday every year, such as victory_day'),
  name_en: z.string(),
  name_bn: z.string(),
  category: HolidayCategory,
  community: z.enum(['muslim', 'hindu', 'christian', 'buddhist', 'ethnic_minorities']).nullable(),
  regions: z.array(z.string()).describe('Districts it applies to. Empty: the whole country'),
  closes: z.array(OfficeKind).describe('Who closes. Empty for optional and cancelled holidays'),
  lunar: z.boolean().describe('The date depends on the moon and can still move while the status is scheduled'),
  status: z.enum(['scheduled', 'confirmed', 'changed', 'cancelled']),
  scheduled_date: date.nullable().describe('The date first announced, when it was changed'),
  verified: z.boolean().describe('False: known only from news reports'),
  documents: z.array(z.string()),
});

export const BanglaDate = z.strictObject({
  year: z.int(),
  month: z.int().min(1).max(12).describe('1 is Boishakh, 12 is Chaitra'),
  day: z.int().min(1).max(31),
  era: z.enum(['bd-2019', 'bd-1987', 'proleptic']).describe('Which calendar rules the date follows'),
  exact: z.boolean().describe('False before 1394 BS, when a printed date could differ by a day or two'),
});

export const BothDates = z.strictObject({
  gregorian: date,
  weekday: z.string(),
  bangla: BanglaDate,
  text_bn: z.string(),
  text_en: z.string(),
  season: z.strictObject({ number: z.int().min(1).max(6), bn: z.string(), en: z.string(), meaning: z.string() }),
});

export const Identified = z.strictObject({
  kind: IdentifierKind,
  valid: z.boolean().describe('The form is right. It says nothing about whether the number exists or whose it is'),
  normalized: z.string().nullable(),
  reason: z.string().nullable().describe('Why it is not valid'),
  notes: z.array(z.enum(['format_only', 'checksum_not_checked', 'birth_year_unconfirmed', 'operator_may_differ'])),
});

export const MobilePrefix = z.strictObject({
  prefix: z.string(),
  operator: z.string().nullable(),
  brand: z.string().nullable(),
  status: z.enum(['active', 'spare', 'closed']),
  note: z.string().nullable(),
});

export const AreaCode = z.strictObject({
  code: z.string(),
  type: z.enum(['area', 'zone', 'pstn', 'ip_telephony']),
  name: z.string(),
  district_ids: z.array(z.string()),
  upazila_id: z.string().nullable(),
  status: z.enum(['active', 'old', 'unconfirmed']),
});

export const Bank = z.strictObject({
  id: z.string(),
  name_en: z.string(),
  name_bn: z.string(),
  short_name: z.string(),
  type: z.enum(['state', 'specialised', 'private', 'islamic', 'foreign', 'digital']),
  website: z.string().nullable(),
  status: z.enum(['active', 'merging', 'not_operating']),
  note: z.string().nullable(),
});

export const Population = z.strictObject({
  place_id: z.string(),
  population: z.int().describe('People counted in the census'),
  male: z.int().nullable().describe('Known for divisions and districts only'),
  female: z.int().nullable(),
  hijra: z.int().nullable(),
  census_year: z.int(),
});

export const UniversityType = z.enum(['public', 'private', 'international']);

export const University = z.strictObject({
  id: z.string(),
  name_en: z.string(),
  name_bn: z.string(),
  type: UniversityType,
  district_id: z.string().nullable().describe('Null when the list of the University Grants Commission has no address'),
  established: z.int().nullable(),
  website: z.string().nullable(),
});

const located = {
  district_id: z.string(),
  upazila_id: z.string().nullable(),
  city_corporation_id: z.string().nullable(),
  lat: z.number(),
  lon: z.number(),
};

export const RailwayStation = z.strictObject({
  id: z.string(),
  name_en: z.string(),
  name_bn: z.string(),
  type: z.enum(['rail', 'metro']).describe('metro: a station of the Dhaka Metro Rail'),
  ...located,
});

export const Airport = z.strictObject({
  id: z.string(),
  iata: z.string().nullable(),
  icao: z.string(),
  name_en: z.string(),
  name_bn: z.string(),
  scheduled_service: z.boolean().describe('Whether airlines fly there on a schedule'),
  ...located,
});

/** Limits on what callers send. */
export const inputs = {
  code,
  date: z.string().max(40).describe('YEAR-MONTH-DAY, such as 2026-12-16'),
  query: z.string().max(100).describe('A name in Bangla or English'),
  amount: z.string().max(100).describe('A number, such as 1234567.5. Bangla digits and commas are fine'),
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  year: z.int().min(1).max(9999),
  limit: z.int().min(1).max(100),
  value: z.string().max(200),
} as const;

/** Types that get a name of their own in the OpenAPI document. MCP clients get them written out in place. */
export const named = {
  Place,
  PlaceRef,
  PlaceDetail,
  PlaceMatch,
  Location,
  PostOffice,
  Postcode,
  PostOfficeMatch,
  Holiday,
  BanglaDate,
  BothDates,
  Identified,
  MobilePrefix,
  AreaCode,
  Bank,
  Population,
  University,
  RailwayStation,
  Airport,
} as const;
