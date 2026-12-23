import { type DateInput, fromDayNumber, parseDate } from '../calendar/dates.ts';
import data from '../data/holidays.json' with { type: 'json' };
import { DeshkitError } from '../errors.ts';
import { oneOf, text, whole } from '../options.ts';
import { lazy, open, readTable } from '../table.ts';
import { clean } from '../text/index.ts';

export type OfficeKind = 'government' | 'bank';
export type HolidayCategory = 'general' | 'executive_order' | 'optional' | 'bank' | 'special';

export interface Holiday {
  date: string;
  /** The same for a holiday every year, such as `victory_day`. */
  key: string;
  nameEn: string;
  nameBn: string;
  category: HolidayCategory;
  /** For optional holidays: whose holiday it is. */
  community: 'muslim' | 'hindu' | 'christian' | 'buddhist' | 'ethnic_minorities' | null;
  /** Districts it applies to. Empty: the whole country. */
  regions: readonly string[];
  /** Who closes. Empty for optional and cancelled holidays. */
  closes: readonly OfficeKind[];
  /** The date depends on the moon and can still move while the status is `scheduled`. */
  lunar: boolean;
  status: 'scheduled' | 'confirmed' | 'changed' | 'cancelled';
  /** The date first announced, when it was changed. */
  scheduledDate: string | null;
  /** False: known only from news reports. */
  verified: boolean;
  /** The official notices behind it. */
  documents: readonly string[];
}

export interface HolidayOptions {
  category?: HolidayCategory | null;
  /** The id of a district, or of a place inside one. Leaves out holidays of other districts. */
  regionId?: string | null;
  start?: DateInput | null;
  end?: DateInput | null;
  includeCancelled?: boolean;
}

export interface WorkingDayOptions {
  kind?: OfficeKind;
  /** The id of a district, or of a place inside one. The three hill districts have a holiday of their own. */
  regionId?: string | null;
}

interface Stored {
  years: number[];
  names: Record<string, [string, string]>;
  working_days: [string, OfficeKind[], string[]][];
  districts: string[];
  /** Districts of the places without a BBS code. */
  uncoded: Record<string, string>;
}
const stored = /* @__PURE__ */ lazy(() => open(data) as Stored);
const byYear = /* @__PURE__ */ lazy(() => {
  const out = new Map<number, Holiday[]>(stored().years.map((y) => [y, []]));
  for (const row of readTable<Omit<Holiday, 'nameEn' | 'nameBn'>>(data)) {
    const [nameEn, nameBn] = stored().names[row.key] as [string, string];
    const { date, key, ...rest } = row;
    out.get(Number(date.slice(0, 4)))?.push(Object.freeze({ date, key, nameEn, nameBn, ...rest }));
  }
  return out;
});

/** The years with holiday data. */
export function holidayYears(): number[] {
  return [...stored().years];
}

function ofYear(year: number): Holiday[] {
  const found = byYear().get(year);
  if (!found) {
    const [first, last] = [stored().years[0], stored().years.at(-1)];
    throw new DeshkitError('year_not_covered', `there is no holiday data for ${year}; it covers ${first} to ${last}`);
  }
  return found;
}

/** The district a region is in. The id of a place inside one starts with the district's code; the rest is not looked up. */
function districtOf(regionId: string | null): string | null {
  if (regionId === null) return null;
  const id = clean(text('region_id', regionId)).toLowerCase();
  const m = /^(?:ds-([0-9]{4})|(?:up|cc|un)-([0-9]{4})[0-9]{4})$/.exec(id);
  const code = m?.[1] ?? m?.[2];
  const district = code ? `ds-${code}` : Object.hasOwn(stored().uncoded, id) ? stored().uncoded[id] : undefined;
  if (district && stored().districts.includes(district)) return district;
  if (id.startsWith('dv-')) {
    throw new DeshkitError('invalid_argument', 'region_id must be a district or a place inside one');
  }
  throw new DeshkitError('not_found', 'no place has the region_id given');
}

const applies = (h: Holiday, district: string | null): boolean =>
  !h.regions.length || (district !== null && h.regions.includes(district));

/** Holidays of a year, by date. Without `regionId` it includes those of single districts; see `regions`. */
export function holidays(year: number, options: HolidayOptions = {}): Holiday[] {
  const { category = null, regionId = null, start = null, end = null, includeCancelled = false } = options;
  whole('year', year, 1, 9999);
  if (category !== null) oneOf('category', category, ['general', 'executive_order', 'optional', 'bank', 'special']);
  const district = districtOf(regionId);
  const iso = (d: DateInput): string => fromDayNumber(parseDate(d).dayNumber);
  const [from, to] = [start === null ? '' : iso(start), end === null ? '9999-12-31' : iso(end)];
  return ofYear(year).filter(
    (h) =>
      (category === null || h.category === category) &&
      (district === null || applies(h, district)) &&
      h.date >= from &&
      h.date <= to &&
      (includeCancelled || h.status !== 'cancelled'),
  );
}

function closedOn(date: string, year: number, kind: OfficeKind, district: string | null): boolean {
  return ofYear(year).some((h) => h.date === date && h.closes.includes(kind) && applies(h, district));
}

function read({ kind = 'government', regionId = null }: WorkingDayOptions): {
  kind: OfficeKind;
  district: string | null;
} {
  return { kind: oneOf('kind', kind, ['government', 'bank']), district: districtOf(regionId) };
}

/** Whether offices or banks are closed for a holiday. Weekends are not holidays. */
export function isHoliday(date: DateInput, options: WorkingDayOptions = {}): boolean {
  const { kind, district } = read(options);
  const { dayNumber, year } = parseDate(date);
  return closedOn(fromDayNumber(dayNumber), year, kind, district);
}

function works(dayNumber: number, kind: OfficeKind, district: string | null): boolean {
  const date = fromDayNumber(dayNumber);
  const closed = closedOn(date, Number(date.slice(0, 4)), kind, district);
  if (stored().working_days.some(([d, opens]) => d === date && opens.includes(kind))) return true;
  const weekday = (((dayNumber + 3) % 7) + 7) % 7; // 0 is Monday
  return weekday !== 4 && weekday !== 5 && !closed;
}

/** Whether government offices or banks are open: not Friday, Saturday or a holiday. */
export function isWorkingDay(date: DateInput, options: WorkingDayOptions = {}): boolean {
  const { kind, district } = read(options);
  return works(parseDate(date).dayNumber, kind, district);
}

/** The first working day after a date. */
export function nextWorkingDay(date: DateInput, options: WorkingDayOptions = {}): string {
  return addWorkingDays(date, 1, options);
}

/** Move by a number of working days, forward or back. 0 gives the same date. */
export function addWorkingDays(date: DateInput, days: number, options: WorkingDayOptions = {}): string {
  const { kind, district } = read(options);
  let { dayNumber } = parseDate(date);
  const step = whole('days', days, -5000, 5000) < 0 ? -1 : 1;
  for (let left = Math.abs(days); left > 0; ) {
    dayNumber += step;
    if (works(dayNumber, kind, district)) left -= 1;
  }
  return fromDayNumber(dayNumber);
}
