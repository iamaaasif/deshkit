import data from './data/meta.json' with { type: 'json' };
import { camelKeys, open } from './table.ts';

const meta = /* @__PURE__ */ open(data) as {
  data_version: string;
  data_license: string;
  attribution: string;
  country: object;
  currency: object;
};

/** Version of the data, as year.month.patch. */
export const DATA_VERSION: string = meta.data_version;
export const DATA_LICENSE: string = meta.data_license;

/** The text to show when you pass the data on, as its sources' licences ask. */
export function attribution(): string {
  return meta.attribution;
}

export interface Country {
  nameEn: string;
  nameBn: string;
  isoAlpha2: string;
  isoAlpha3: string;
  isoNumeric: string;
  callingCode: string;
  timeZone: string;
  utcOffset: string;
  daylightSaving: boolean;
  /** Days when government offices and banks are closed. */
  weekend: readonly string[];
}

export interface Currency {
  code: string;
  numericCode: string;
  symbol: string;
  shortEn: string;
  nameEn: string;
  nameBn: string;
  unitEn: string;
  unitBn: string;
  minorUnitEn: string;
  minorUnitBn: string;
  /** Poisha in a taka. */
  minorUnits: number;
  decimals: number;
}

/** Codes, time zone and weekend of Bangladesh. */
export function country(): Country {
  return camelKeys<Country>(meta.country);
}

/** Codes and names of the taka. */
export function currency(): Currency {
  return camelKeys<Currency>(meta.currency);
}
