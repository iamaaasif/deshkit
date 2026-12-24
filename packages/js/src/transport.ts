import airportData from './data/airports.json' with { type: 'json' };
import stationData from './data/railway_stations.json' with { type: 'json' };
import { readDistrict } from './district.ts';
import { lazy, readTable } from './table.ts';

export interface RailwayStation {
  id: string;
  nameEn: string;
  nameBn: string;
  /** `metro` is a station of the Dhaka Metro Rail. */
  type: 'rail' | 'metro';
  districtId: string;
  upazilaId: string | null;
  cityCorporationId: string | null;
  lat: number;
  lon: number;
}

export interface Airport {
  id: string;
  /** Null when the airport has no IATA code. */
  iata: string | null;
  icao: string;
  nameEn: string;
  nameBn: string;
  /** Whether airlines fly there on a schedule. */
  scheduledService: boolean;
  districtId: string;
  upazilaId: string | null;
  cityCorporationId: string | null;
  lat: number;
  lon: number;
}

const stations = /* @__PURE__ */ lazy(() => readTable<RailwayStation>(stationData));
const allAirports = /* @__PURE__ */ lazy(() => readTable<Airport>(airportData));

/** The railway and metro stations in use, or those of one district. */
export function railwayStations(options: { districtId?: string | null } = {}): RailwayStation[] {
  const district = readDistrict(options.districtId);
  return stations().filter((s) => district === null || s.districtId === district);
}

/** The airports with an ICAO code, also those that no airline uses. */
export function airports(): Airport[] {
  return [...allAirports()];
}
