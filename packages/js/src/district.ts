import { DeshkitError } from './errors.ts';
import { getPlace } from './geo/index.ts';

/** The id of the district that a filter names, or null when there is no filter. */
export function readDistrict(id: string | null | undefined): string | null {
  if (id === null || id === undefined) return null;
  const place = getPlace(id);
  if (place.level === 'district') return place.id;
  throw new DeshkitError('invalid_argument', 'district_id must be a district');
}
