import language from '../data/language.json' with { type: 'json' };
import { DeshkitError } from '../errors.ts';
import { oneOf } from '../options.ts';
import { open } from '../table.ts';
import { type NumberInput, round, toDecimal } from './decimal.ts';
import type { NumberSystem } from './index.ts';

const BANGLA = /* @__PURE__ */ (open(language) as { number_words: string[] }).number_words;
const ONES = (
  'Zero One Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve Thirteen Fourteen Fifteen Sixteen ' +
  'Seventeen Eighteen Nineteen'
).split(' ');
const TENS = '- - Twenty Thirty Forty Fifty Sixty Seventy Eighty Ninety'.split(' ');
const INTERNATIONAL: [bigint, string][] = [
  [1_000_000_000_000_000n, 'Quadrillion'],
  [1_000_000_000_000n, 'Trillion'],
  [1_000_000_000n, 'Billion'],
  [1_000_000n, 'Million'],
  [1000n, 'Thousand'],
];
const CRORE = 10_000_000n;
const LIMIT = 10n ** 18n;

export type Lang = 'en' | 'bn';
/** `formal` writes শত and লক্ষ, as on cheques. `common` writes শো and লাখ. English is the same in both. */
export type WordStyle = 'formal' | 'common';

export interface WordsOptions {
  lang?: Lang;
  /** Lakh and crore, or million and billion. Bangla always uses lakh and crore. */
  system?: NumberSystem;
  style?: WordStyle;
}
export type AmountWordsOptions = Omit<WordsOptions, 'system'>;

function belowHundred(n: number): string {
  if (n < 20) return ONES[n] as string;
  const one = n % 10;
  return (TENS[(n - one) / 10] as string) + (one ? `-${ONES[one]}` : '');
}

function english(n: bigint, system: NumberSystem): string {
  const parts: string[] = [];
  let rest = n;
  const take = (size: bigint, name: string): void => {
    if (rest >= size) parts.push(`${english(rest / size, system)} ${name}`);
    rest %= size;
  };
  if (system === 'international') for (const [size, name] of INTERNATIONAL) take(size, name);
  else {
    take(CRORE, 'Crore');
    take(100_000n, 'Lakh');
    take(1000n, 'Thousand');
  }
  take(100n, 'Hundred');
  if (rest || !parts.length) parts.push(belowHundred(Number(rest)));
  return parts.join(' ');
}

function bangla(n: bigint, style: WordStyle): string {
  const [hundred, lakh] = style === 'formal' ? ['শত', 'লক্ষ'] : ['শো', 'লাখ'];
  const parts: string[] = [];
  let rest = n;
  const take = (size: bigint, name: string): void => {
    if (rest >= size) parts.push(bangla(rest / size, style) + name);
    rest %= size;
  };
  take(CRORE, ' কোটি');
  take(100_000n, ` ${lakh}`);
  take(1000n, ' হাজার');
  take(100n, hundred as string);
  if (rest || !parts.length) parts.push(BANGLA[Number(rest)] as string);
  return parts.join(' ');
}

function spell(digits: string, lang: Lang, system: NumberSystem, style: WordStyle): string {
  const n = BigInt(digits);
  if (n >= LIMIT) throw new DeshkitError('out_of_range', 'words are available below 10^18');
  return lang === 'en' ? english(n, system) : bangla(n, style);
}

function check(lang: Lang, style: WordStyle): void {
  oneOf('lang', lang, ['en', 'bn']);
  oneOf('style', style, ['formal', 'common']);
}

/** `numberToWords(12345678)` is `One Crore Twenty-Three Lakh Forty-Five Thousand Six Hundred Seventy-Eight`. */
export function numberToWords(n: NumberInput, options: WordsOptions = {}): string {
  const { lang = 'en', system = 'south_asian', style = 'formal' } = options;
  check(lang, style);
  oneOf('system', system, ['south_asian', 'international']);
  if (lang === 'bn' && system === 'international') {
    throw new DeshkitError('invalid_argument', 'Bangla words always use lakh and crore');
  }
  const { negative, whole, fraction } = toDecimal(n);
  if (/[1-9]/.test(fraction)) throw new DeshkitError('invalid_number', 'expected a whole number');
  const minus = lang === 'en' ? 'Minus ' : 'ঋণাত্মক ';
  return (negative ? minus : '') + spell(whole, lang, system, style);
}

/**
 * An amount as a cheque needs it: `Taka One Hundred and Fifty Poisha Only`. More than two decimals are rounded, with
 * a half going up.
 */
export function amountToWords(amount: NumberInput, options: AmountWordsOptions = {}): string {
  const { lang = 'en', style = 'formal' } = options;
  check(lang, style);
  const { negative, whole, fraction } = round(toDecimal(amount), 2);
  if (negative) throw new DeshkitError('out_of_range', 'an amount in words cannot be negative');
  const taka = spell(whole, lang, 'south_asian', style);
  const poisha = fraction === '00' ? '' : spell(fraction, lang, 'south_asian', style);
  if (lang === 'bn') return `${taka} টাকা ${poisha ? `${poisha} পয়সা ` : ''}মাত্র`;
  return `Taka ${taka}${poisha ? ` and ${poisha} Poisha` : ''} Only`;
}
