import offices from '../data/post_offices.json' with { type: 'json' };
import { DeshkitError } from '../errors.ts';
import { getPlace, parents } from '../geo/index.ts';
import { whole } from '../options.ts';
import { type MatchKind, matchNames, type NameKeys, nameKeys, queryKeys } from '../search.ts';
import { lazy, readTable } from '../table.ts';
import { clean } from '../text/index.ts';

export interface PostOffice {
  postcode: string;
  nameEn: string;
  /** Postal thana. It is a postal area, not always an upazila. */
  thana: string;
  districtId: string;
  upazilaId: string | null;
  cityCorporationId: string | null;
  /** How the upazila or city corporation was found. `district` means neither is known. */
  linkMethod: 'thana_name' | 'metro_thana' | 'coordinates' | 'manual' | 'district';
  lat: number;
  lon: number;
}

export interface PostcodeResult {
  postcode: string;
  postOffices: PostOffice[];
}

export interface PostOfficeMatch {
  postOffice: PostOffice;
  match: MatchKind;
  name: string;
}

const all = /* @__PURE__ */ lazy(() => readTable<PostOffice>(offices));
const keyed = /* @__PURE__ */ lazy((): NameKeys<PostOffice & { id: string }>[] =>
  all().map((o) => {
    // The offices have English names only. The names of the upazila or city and of the district help to find them in
    // Bangla, and by both old and new names.
    const area = getPlace(o.upazilaId ?? o.cityCorporationId ?? o.districtId);
    const areas = [area, ...parents(area.id)].filter((p) => p.level !== 'division');
    const names = areas.flatMap((p) => [p.nameEn, p.nameBn, ...p.aliases.map((a) => a.name)]);
    return nameKeys({ ...o, id: o.postcode }, [o.nameEn], [o.thana, ...names]);
  }),
);

/** Every post office, or those of one district. */
export function postOffices(options: { districtId?: string | null } = {}): PostOffice[] {
  const district = readDistrict(options.districtId);
  return all().filter((o) => district === null || o.districtId === district);
}

function readDistrict(id: string | null | undefined): string | null {
  if (id === null || id === undefined) return null;
  const place = getPlace(id);
  if (place.level === 'district') return place.id;
  throw new DeshkitError('invalid_argument', 'district_id must be a district');
}

export function cleanPostcode(code: string): string {
  return clean(String(code));
}

export function postcodeExists(code: string): boolean {
  return all().some((o) => o.postcode === code);
}

/** The post offices of a postcode, such as `1000` or `১০০০`. */
export function lookupPostcode(code: string): PostcodeResult {
  const postcode = cleanPostcode(code);
  if (!/^\d{4}$/.test(postcode)) throw new DeshkitError('invalid_argument', 'a postcode has 4 digits');
  const postOffices = all().filter((o) => o.postcode === postcode);
  if (!postOffices.length) throw new DeshkitError('not_found', `no post office has the postcode ${postcode}`);
  return { postcode, postOffices };
}

/** Search by post office, postal thana, upazila, city or district, or by the first digits of a postcode. */
export function searchPostOffices(
  query: string,
  options: { districtId?: string | null; limit?: number } = {},
): PostOfficeMatch[] {
  const { districtId = null, limit = 10 } = options;
  whole('limit', limit, 1, 100);
  const keys = queryKeys(query);
  const district = readDistrict(districtId);
  const wanted = keyed().filter(({ item }) => district === null || item.districtId === district);
  const result = ({ id: _, ...postOffice }: PostOffice & { id: string }): PostOffice => postOffice;
  if (/^[0-9]+$/.test(keys.exact)) {
    return wanted
      .filter(({ item }) => item.postcode.startsWith(keys.exact))
      .slice(0, limit)
      .map(({ item }) => ({
        postOffice: result(item),
        match: item.postcode === keys.exact ? 'exact' : 'prefix',
        name: item.postcode,
      }));
  }
  return matchNames(wanted, keys, limit).map(({ item, match, name }) => ({ postOffice: result(item), match, name }));
}
