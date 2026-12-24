import data from './data/universities.json' with { type: 'json' };
import { readDistrict } from './district.ts';
import { oneOf } from './options.ts';
import { lazy, readTable } from './table.ts';

export type UniversityType = 'public' | 'private' | 'international';

export interface University {
  id: string;
  nameEn: string;
  nameBn: string;
  type: UniversityType;
  /** The district of the address on the list. Null when the list has no address. */
  districtId: string | null;
  established: number | null;
  website: string | null;
}

const all = /* @__PURE__ */ lazy(() => readTable<University>(data));

/** The universities on the lists of the University Grants Commission, without those that it says are closed. */
export function universities(options: { type?: UniversityType | null; districtId?: string | null } = {}): University[] {
  const { type = null } = options;
  if (type !== null) oneOf('type', type, ['public', 'private', 'international']);
  const district = readDistrict(options.districtId);
  return all().filter((u) => (type === null || u.type === type) && (district === null || u.districtId === district));
}
