import { cleanPostcode, postcodeExists } from '../postal/index.ts';
import { clean } from '../text/index.ts';

export type InvalidReason =
  'empty' | 'characters' | 'length' | 'leading_zero' | 'birth_year_out_of_range' | 'not_found';

/**
 * - `format_only`: only the form was checked. The number may not exist, and nothing says whose it is.
 * - `checksum_not_checked`: the number has a check digit, but its rule is not public.
 * - `birth_year_unconfirmed`: the first four digits are read as a birth year, which no official page confirms.
 */
export type ValidationNote = 'format_only' | 'checksum_not_checked' | 'birth_year_unconfirmed';

export interface ValidationResult {
  valid: boolean;
  /** The number without spaces or dashes, in Latin digits. A BIN keeps its one dash. */
  normalized: string | null;
  reason: InvalidReason | null;
  notes: ValidationNote[];
}

const ok = (normalized: string, ...notes: ValidationNote[]): ValidationResult => ({
  valid: true,
  normalized,
  reason: null,
  notes,
});
const fail = (reason: InvalidReason): ValidationResult => ({ valid: false, normalized: null, reason, notes: [] });

/** The digits of a number written with spaces or dashes, or the reason it has none. */
function digitsOf(value: string): { digits: string } | { reason: InvalidReason } {
  const text = clean(String(value));
  if (!text) return { reason: 'empty' };
  if (!/^[0-9](?:[ \u2010-\u2015-]*[0-9])*$/.test(text)) return { reason: 'characters' };
  return { digits: text.replace(/[^0-9]/g, '') };
}

function birthYearFits(digits: string): boolean {
  const year = Number(digits.slice(0, 4));
  return year >= 1900 && year <= new Date().getFullYear();
}

/** National ID: 10 digits (smart card), or 13 or 17 digits (older cards). */
export function validateNid(value: string): ValidationResult {
  const read = digitsOf(value);
  if ('reason' in read) return fail(read.reason);
  const { digits } = read;
  if (digits.length === 10) {
    return digits.startsWith('0') ? fail('leading_zero') : ok(digits, 'format_only', 'checksum_not_checked');
  }
  if (digits.length === 13) return ok(digits, 'format_only');
  if (digits.length !== 17) return fail('length');
  return birthYearFits(digits) ? ok(digits, 'format_only', 'birth_year_unconfirmed') : fail('birth_year_out_of_range');
}

/** Birth registration number: 17 digits. */
export function validateBirthRegistration(value: string): ValidationResult {
  const read = digitsOf(value);
  if ('reason' in read) return fail(read.reason);
  if (read.digits.length !== 17) return fail('length');
  return birthYearFits(read.digits)
    ? ok(read.digits, 'format_only', 'birth_year_unconfirmed')
    : fail('birth_year_out_of_range');
}

/** Electronic taxpayer number (e-TIN): 12 digits. */
export function validateEtin(value: string): ValidationResult {
  const read = digitsOf(value);
  if ('reason' in read) return fail(read.reason);
  return read.digits.length === 12 ? ok(read.digits, 'format_only') : fail('length');
}

/** VAT number (BIN): 13 digits, written `NNNNNNNNN-NNNN`. */
export function validateBin(value: string): ValidationResult {
  const read = digitsOf(value);
  if ('reason' in read) return fail(read.reason);
  const { digits } = read;
  if (digits.length !== 13) return fail('length');
  return ok(`${digits.slice(0, 9)}-${digits.slice(9)}`, 'format_only', 'checksum_not_checked');
}

/** Postcode: 4 digits, and in use. */
export function validatePostcode(value: string): ValidationResult {
  const code = cleanPostcode(value);
  if (!code) return fail('empty');
  if (!/^[0-9]+$/.test(code)) return fail('characters');
  if (code.length !== 4) return fail('length');
  return postcodeExists(code) ? ok(code) : fail('not_found');
}
