import { DeshkitError } from '../errors.ts';
import { clean } from '../text/index.ts';

/** A number, a bigint, or a string such as `12,34,567.50` or `১২৩`. */
export type NumberInput = number | bigint | string;
export type Rounding = 'half_up' | 'half_even';

/** An exact decimal number. Digits are kept as text, so nothing is lost to binary floating point. */
export interface Decimal {
  negative: boolean;
  whole: string;
  fraction: string;
}

// Commas are allowed only where a South Asian or an international number has them.
const NUMBER = /^([+-]?)(\d+|\d{1,2}(?:,\d{2})*,\d{3}|\d{1,3}(?:,\d{3})+)(?:\.(\d+))?$/;
// The longest number the library writes itself, 1.8e308 with commas, has 463 characters.
const MAX_LENGTH = 500;

function make(negative: boolean, whole: string, fraction: string): Decimal {
  const digits = whole.replace(/^0+(?=\d)/, '');
  return { negative: negative && /[1-9]/.test(digits + fraction), whole: digits, fraction };
}

export function parseDecimal(value: string): Decimal {
  const text = value.length <= MAX_LENGTH ? clean(value).replace('\u2212', '-') : '';
  const m = NUMBER.exec(text);
  if (!m) throw new DeshkitError('invalid_number', 'expected a number such as 1234567.5, 12,34,567.50 or ১২৩');
  return make(m[1] === '-', (m[2] as string).replaceAll(',', ''), m[3] ?? '');
}

/** Write out a number the way it prints, so 1.005 is 1.005 and not 1.00499999999999989. */
export function toDecimal(value: NumberInput): Decimal {
  if (typeof value === 'string') return parseDecimal(value);
  if (typeof value === 'bigint') return parseDecimal(String(value));
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new DeshkitError('invalid_number', 'expected a finite number');
  }
  const [digits = '', power = '0'] = String(Math.abs(value)).split('e');
  const [whole = '', fraction = ''] = digits.split('.');
  const point = whole.length + Number(power);
  const all = whole + fraction;
  return point <= 0
    ? make(value < 0, '0', '0'.repeat(-point) + all)
    : make(value < 0, all.slice(0, point).padEnd(point, '0'), all.slice(point));
}

function addOne(digits: string): string {
  const kept = digits.replace(/9*$/, '');
  const nines = '0'.repeat(digits.length - kept.length);
  if (kept === '') return `1${nines}`;
  return kept.slice(0, -1) + String(Number(kept.slice(-1)) + 1) + nines;
}

export function round(value: Decimal, decimals: number, rounding: Rounding = 'half_up'): Decimal {
  const { negative, whole, fraction } = value;
  if (fraction.length <= decimals) return make(negative, whole, fraction.padEnd(decimals, '0'));
  const kept = whole + fraction.slice(0, decimals);
  const next = fraction.charAt(decimals);
  const tie = next === '5' && !/[1-9]/.test(fraction.slice(decimals + 1));
  const up = tie && rounding === 'half_even' ? Number(kept.slice(-1)) % 2 === 1 : next >= '5';
  const digits = up ? addOne(kept) : kept;
  const point = digits.length - decimals;
  return make(negative, digits.slice(0, point), digits.slice(point));
}
