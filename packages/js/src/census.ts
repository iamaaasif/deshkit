import data from './data/population.json' with { type: 'json' };
import { DeshkitError } from './errors.ts';
import { getPlace } from './geo/index.ts';
import { text } from './options.ts';
import { lazy, readTable } from './table.ts';

export interface Population {
  placeId: string;
  population: number;
  /** Male, female and hijra are known for divisions and districts only. */
  male: number | null;
  female: number | null;
  hijra: number | null;
  censusYear: number;
}

const byPlace = /* @__PURE__ */ lazy(() => new Map(readTable<Population>(data).map((p) => [p.placeId, p])));

/**
 * The population of a division, district, upazila or city corporation, as counted in the 2022 census. Null for a
 * place that is newer than the census. The figure of an upazila includes the part of a city corporation that lies in it.
 */
export function population(id: string): Population | null {
  if (/^\s*un-/i.test(text('id', id))) throw new DeshkitError('not_found', 'there are no figures for unions');
  return byPlace().get(getPlace(id).id) ?? null;
}

/** Every figure of the 2022 census, for exports. */
export const populations = (): Population[] => [...byPlace().values()];
