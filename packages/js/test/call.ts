import * as deshkit from '../src/index.ts';

export interface Case {
  id: string;
  fn: string;
  args: Record<string, unknown>;
  expect?: unknown;
  error?: string;
}

export const camel = (s: string): string => s.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase());

/** Which arguments are positional, in order. Everything else goes in the options object. */
const POSITIONAL: Record<string, string[]> = {
  add_working_days: ['date', 'days'],
  amount_to_words: ['amount'],
  area_codes: [],
  banks: [],
  children: ['id'],
  country: [],
  currency: [],
  format_bangla_date: ['date'],
  format_money: ['amount'],
  format_number: ['value'],
  format_phone: ['value'],
  from_bangla_date: ['year', 'month', 'day'],
  get_place: ['code'],
  holiday_years: [],
  holidays: ['year'],
  is_bangla: ['value'],
  is_holiday: ['date'],
  is_working_day: ['date'],
  list_places: ['level'],
  lookup_postcode: ['code'],
  mobile_prefixes: [],
  nearest_place: ['lat', 'lon'],
  next_working_day: ['date'],
  normalize_bangla: ['value'],
  number_to_words: ['n'],
  parents: ['id'],
  parse_number: ['value'],
  parse_phone: ['value'],
  post_offices: [],
  search_key: ['value'],
  search_places: ['query'],
  search_post_offices: ['query'],
  season: ['month'],
  to_bangla_date: ['date'],
  to_bangla_digits: ['value'],
  to_latin_digits: ['value'],
  validate_bin: ['value'],
  validate_birth_registration: ['value'],
  validate_etin: ['value'],
  validate_nid: ['value'],
  validate_postcode: ['value'],
};

export const FUNCTIONS: string[] = Object.keys(POSITIONAL);

export function call(c: Case): unknown {
  const fn = (deshkit as Record<string, unknown>)[camel(c.fn)];
  const names = POSITIONAL[c.fn];
  if (typeof fn !== 'function' || !names) throw new Error(`no such function ${c.fn}`);
  const rest = Object.entries(c.args).filter(([k]) => !names.includes(k));
  const args = names.map((n) => c.args[n]);
  if (rest.length) args.push(Object.fromEntries(rest.map(([k, v]) => [camel(k), v])));
  return fn(...args);
}
