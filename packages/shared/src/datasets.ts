import * as d from 'deshkit';

const LEVELS: d.Level[] = ['division', 'district', 'upazila', 'city_corporation', 'union'];

interface Dataset {
  summary: string;
  rows: () => object[];
}

/** Whole tables, for programs that want all rows. */
export const datasets: Record<string, Dataset> = {
  divisions: { summary: 'Divisions', rows: () => d.listPlaces('division') },
  districts: { summary: 'Districts', rows: () => d.listPlaces('district') },
  upazilas: { summary: 'Upazilas', rows: () => d.listPlaces('upazila') },
  city_corporations: { summary: 'City corporations', rows: () => d.listPlaces('city_corporation') },
  unions: { summary: 'Unions', rows: () => d.listPlaces('union') },
  former_places: {
    summary: 'Units that no longer exist, with what replaced them',
    rows: () =>
      LEVELS.flatMap((level) => d.listPlaces(level, { includeFormer: true })).filter((p) => p.validTo ?? p.replacedBy),
  },
  post_offices: { summary: 'Post offices with postcodes', rows: () => d.postOffices() },
  holidays: {
    summary: 'Holidays of all years, with cancelled ones',
    rows: () => d.holidayYears().flatMap((year) => d.holidays(year, { includeCancelled: true })),
  },
  banks: { summary: 'Scheduled banks', rows: () => d.banks() },
  mobile_prefixes: { summary: 'Mobile prefixes', rows: () => d.mobilePrefixes() },
  area_codes: { summary: 'Landline area codes and IP telephony codes', rows: () => d.areaCodes() },
  population: {
    summary: 'People in each division, district, upazila and city corporation, in the 2022 census',
    rows: () =>
      LEVELS.filter((l) => l !== 'union').flatMap((l) => d.listPlaces(l).flatMap((p) => d.population(p.id) ?? [])),
  },
  universities: { summary: 'Universities', rows: () => d.universities() },
  railway_stations: { summary: 'Railway and metro stations in use', rows: () => d.railwayStations() },
  airports: { summary: 'Airports', rows: () => d.airports() },
};
