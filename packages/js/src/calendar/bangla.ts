import { DeshkitError } from '../errors.ts';
import { type DateInput, fromDayNumber, isLeapYear, parseDate, toDayNumber } from './dates.ts';

/** Which rules a Bangla date follows. See docs/decisions/0004. */
export type Era = 'bd-2019' | 'bd-1987' | 'proleptic';

export interface BanglaDate {
  /** Bangabda year, e.g. 1433. */
  year: number;
  /** 1 (Boishakh) to 12 (Chaitra). */
  month: number;
  day: number;
  era: Era;
  /** False before 1394 BS, when the printed date could differ by a day or two. */
  exact: boolean;
}

/** Bangabda 1 began in 594, so 1 Boishakh of year Y is 14 April of Y + 593. */
const YEAR_OFFSET = 593;
const FIRST_YEAR = 1;
const LAST_YEAR = 9999 - YEAR_OFFSET - 1;

function eraOf(year: number): Era {
  if (year >= 1426) return 'bd-2019';
  return year >= 1394 ? 'bd-1987' : 'proleptic';
}

/** Month lengths of a Bangla year. Falgun and Chaitra fall in the next Gregorian year. */
function monthLengths(year: number): number[] {
  const leap = isLeapYear(year + YEAR_OFFSET + 1) ? 1 : 0;
  return eraOf(year) === 'bd-1987'
    ? [31, 31, 31, 31, 31, 30, 30, 30, 30, 30, 30 + leap, 30]
    : [31, 31, 31, 31, 31, 31, 30, 30, 30, 30, 29 + leap, 30];
}

/** Convert a Gregorian date to the Bangla calendar used in Bangladesh. */
export function toBanglaDate(date: DateInput): BanglaDate {
  const { year: gregorian, dayNumber } = parseDate(date);
  const start = dayNumber >= toDayNumber(gregorian, 4, 14) ? gregorian : gregorian - 1;
  const year = start - YEAR_OFFSET;
  if (year < FIRST_YEAR || year > LAST_YEAR) {
    throw new DeshkitError('out_of_range', 'the date is outside the Bangla years 1 to 9405');
  }
  let day = dayNumber - toDayNumber(start, 4, 14) + 1;
  let month = 1;
  for (const length of monthLengths(year)) {
    if (day <= length) break;
    day -= length;
    month += 1;
  }
  const era = eraOf(year);
  return { year, month, day, era, exact: era !== 'proleptic' };
}

/** Convert a Bangla date to a Gregorian `YYYY-MM-DD` string. */
export function fromBanglaDate(year: number, month: number, day: number): string {
  if (![year, month, day].every(Number.isInteger)) {
    throw new DeshkitError('invalid_date', 'year, month and day must be whole numbers');
  }
  if (year < FIRST_YEAR || year > LAST_YEAR) {
    throw new DeshkitError('out_of_range', 'the year must be from 1 to 9405');
  }
  const lengths = monthLengths(year);
  const length = lengths[month - 1];
  if (length === undefined || day < 1 || day > length) {
    throw new DeshkitError('invalid_date', 'no such day in that Bangla month');
  }
  const before = lengths.slice(0, month - 1).reduce((sum, n) => sum + n, 0);
  return fromDayNumber(toDayNumber(year + YEAR_OFFSET, 4, 14) + before + day - 1);
}
