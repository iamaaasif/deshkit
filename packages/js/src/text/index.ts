import language from '../data/language.json' with { type: 'json' };
import { toDecimal } from '../numbers/decimal.ts';
import { text as checkText } from '../options.ts';
import { open } from '../table.ts';

const { accents, latin, bangla } = /* @__PURE__ */ open(language) as {
  accents: Record<string, string>;
  latin: [string, string][];
  bangla: [string, string][];
};

const NUKTA = '\u09bc';
// Zero-width characters, direction marks, the byte order mark and the soft hyphen.
const INVISIBLE = /[\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u2064\u2066-\u2069\ufeff]/g;
// Written out because \s and trim() differ between JavaScript, Python and PHP.
const SPACES = /[\t-\r \u0085\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]+/g;

/** Latin digits, no invisible characters, and single plain spaces between words. */
export function clean(value: string): string {
  return toLatinDigits(value.replace(INVISIBLE, '').replace(SPACES, ' ').replace(/^ | $/g, ''));
}

/** A number with all its digits: 1e21 is 1 and 21 zeros. */
function written(value: string | number): string {
  if (typeof value === 'string') return value;
  const { negative, whole, fraction } = toDecimal(value);
  return `${negative ? '-' : ''}${whole}${fraction && `.${fraction}`}`;
}

/** Change Bangla digits to 0-9. Everything else stays. */
export function toLatinDigits(value: string | number): string {
  return written(value).replace(/[০-৯]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 0x09e6 + 48));
}

/** Change 0-9 to Bangla digits. Everything else stays. */
export function toBanglaDigits(value: string | number): string {
  return written(value).replace(/[0-9]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 48 + 0x09e6));
}

/**
 * Give Bangla text one spelling for what looks the same: Unicode NFC forms, no invisible characters, the modern
 * khanda ta, and single spaces.
 */
export function normalizeBangla(value: string): string {
  return checkText('value', value)
    .replaceAll('\u09a4\u09cd\u200d', '\u09ce')
    .replace(INVISIBLE, '')
    .replaceAll('\u09dc', `\u09a1${NUKTA}`)
    .replaceAll('\u09dd', `\u09a2${NUKTA}`)
    .replaceAll('\u09df', `\u09af${NUKTA}`)
    .replaceAll(`\u09ac${NUKTA}`, '\u09b0')
    .replaceAll('\u09c7\u09be', '\u09cb')
    .replaceAll('\u09c7\u09d7', '\u09cc')
    .replaceAll('\u0985\u09be', '\u0986')
    .replace(SPACES, ' ')
    .replace(/^ | $/g, '');
}

/** Whether most letters are Bangla. */
export function isBangla(value: string): boolean {
  let bn = 0;
  let other = 0;
  for (const c of checkText('value', value)) {
    if (/[\u0980-\u09ff]/.test(c)) bn += 1;
    else if (/[A-Za-z\u00c0-\u024f]/.test(c)) other += 1;
  }
  return bn > other;
}

/** Lower-case letters and digits only, without accents. Two names with the same key are the same name. */
export function nameKey(value: string): string {
  let out = '';
  for (const c of toLatinDigits(normalizeBangla(value))) {
    const plain = accents[c] ?? c.replace(/[A-Z]/, (l) => String.fromCharCode(l.charCodeAt(0) + 32));
    if (/^[a-z0-9\u0980-\u09ff]+$/.test(plain)) out += plain;
  }
  return out;
}

const DOUBLE = /([a-z])\1+/g;

/** A looser key that also joins spellings of the same sound, such as Kushtia and Kustia. */
export function searchKey(value: string): string {
  let out = nameKey(value);
  for (const [from, to] of latin) out = out.replaceAll(from, to);
  for (const [from, to] of bangla) out = out.replaceAll(from, to);
  return out.replace(DOUBLE, '$1');
}
