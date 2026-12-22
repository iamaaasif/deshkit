import { DeshkitError } from '../errors.ts';

const DAY_MS = 86_400_000;
const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

/** A calendar date: `YYYY-MM-DD`, or a Date, whose local year, month and day are used. */
export type DateInput = string | Date;

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

const pad = (n: number, width: number): string => String(n).padStart(width, '0');

/** Days since 1970-01-01. Dates are plain calendar dates, so no time zone is involved. */
export function toDayNumber(year: number, month: number, day: number): number {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return Math.round(date.getTime() / DAY_MS);
}

export function fromDayNumber(days: number): string {
  const date = new Date(days * DAY_MS);
  return `${pad(date.getUTCFullYear(), 4)}-${pad(date.getUTCMonth() + 1, 2)}-${pad(date.getUTCDate(), 2)}`;
}

/** Check a date and return its parts and day number. */
export function parseDate(input: DateInput): { year: number; month: number; day: number; dayNumber: number } {
  let parts: [number, number, number] | undefined;
  if (input instanceof Date) {
    if (!Number.isNaN(input.getTime())) parts = [input.getFullYear(), input.getMonth() + 1, input.getDate()];
  } else if (typeof input === 'string') {
    const m = ISO.exec(input);
    if (m) parts = [Number(m[1]), Number(m[2]), Number(m[3])];
  }
  if (parts) {
    const [year, month, day] = parts;
    if (year >= 1 && year <= 9999) {
      const dayNumber = toDayNumber(year, month, day);
      if (fromDayNumber(dayNumber) === `${pad(year, 4)}-${pad(month, 2)}-${pad(day, 2)}`) {
        return { year, month, day, dayNumber };
      }
    }
  }
  throw new DeshkitError('invalid_date', 'expected a real calendar date as YYYY-MM-DD or a Date');
}
