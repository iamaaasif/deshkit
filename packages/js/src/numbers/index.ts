import { DeshkitError } from '../errors.ts';
import { oneOf, text, whole as wholeNumber } from '../options.ts';
import { toBanglaDigits } from '../text/index.ts';
import { type Decimal, type NumberInput, parseDecimal, type Rounding, round, toDecimal } from './decimal.ts';

export { toBanglaDigits, toLatinDigits } from '../text/index.ts';
export type { NumberInput, Rounding } from './decimal.ts';
export {
  type AmountWordsOptions,
  amountToWords,
  type Lang,
  numberToWords,
  type WordStyle,
  type WordsOptions,
} from './words.ts';

export type Digits = 'latin' | 'bangla';
export type NumberSystem = 'south_asian' | 'international';

export interface FormatNumberOptions {
  /** Digits after the point, 0 to 20. Left out: as many as the number has. */
  decimals?: number | null;
  digits?: Digits;
  /** `south_asian` groups as 12,34,567 and `international` as 1,234,567. */
  system?: NumberSystem;
  /** What to do with an exact half: `half_up` moves away from zero, `half_even` goes to the even digit. */
  rounding?: Rounding;
}

export interface FormatMoneyOptions extends Omit<FormatNumberOptions, 'decimals'> {
  /** `symbol` writes ৳1,234.50, `tk` Tk 1,234.50 and `code` BDT 1,234.50. */
  style?: MoneyStyle;
  decimals?: number;
}
export type MoneyStyle = 'symbol' | 'tk' | 'code';

const PREFIX: Record<MoneyStyle, string> = { symbol: '৳', tk: 'Tk ', code: 'BDT ' };

function group(whole: string, system: NumberSystem): string {
  if (system === 'international') return whole.replace(/\B(?=(\d{3})+$)/g, ',');
  const head = whole.slice(0, -3);
  return head ? `${head.replace(/\B(?=(\d{2})+$)/g, ',')},${whole.slice(-3)}` : whole;
}

function format(value: Decimal, prefix: string, options: FormatNumberOptions): string {
  const { decimals = null, digits = 'latin', system = 'south_asian', rounding = 'half_up' } = options;
  oneOf('digits', digits, ['latin', 'bangla']);
  oneOf('system', system, ['south_asian', 'international']);
  oneOf('rounding', rounding, ['half_up', 'half_even']);
  const exact = decimals === null ? value : round(value, wholeNumber('decimals', decimals, 0, 20), rounding);
  const number = group(exact.whole, system) + (exact.fraction ? `.${exact.fraction}` : '');
  return (exact.negative ? '-' : '') + prefix + (digits === 'bangla' ? toBanglaDigits(number) : number);
}

/** `formatNumber(1234567.5)` is `12,34,567.5`. */
export function formatNumber(value: NumberInput, options: FormatNumberOptions = {}): string {
  return format(toDecimal(value), '', options);
}

/** `formatMoney(1234.5)` is `৳1,234.50`. */
export function formatMoney(amount: NumberInput, options: FormatMoneyOptions = {}): string {
  const { style = 'symbol', decimals = 2, ...rest } = options;
  return format(toDecimal(amount), PREFIX[oneOf('style', style, ['symbol', 'tk', 'code'])], { ...rest, decimals });
}

/** Read a number written with Latin or Bangla digits, with or without commas. */
export function parseNumber(value: string): number {
  const { negative, whole, fraction } = parseDecimal(text('value', value));
  const number = Number(`${whole}.${fraction || '0'}`);
  if (number > Number.MAX_SAFE_INTEGER) {
    throw new DeshkitError('out_of_range', 'the number is too large to hold exactly; keep it as text');
  }
  return negative && number !== 0 ? -number : number;
}
