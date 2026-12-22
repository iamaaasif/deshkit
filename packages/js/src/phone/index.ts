import telecom from '../data/telecom.json' with { type: 'json' };
import { DeshkitError } from '../errors.ts';
import { oneOf } from '../options.ts';
import { lazy, open, readTable } from '../table.ts';
import { clean } from '../text/index.ts';

export interface MobilePrefix {
  prefix: string;
  operator: string | null;
  brand: string | null;
  status: 'active' | 'spare' | 'closed';
  note: string | null;
}

export interface AreaCode {
  code: string;
  /** An old area code, one of the zones that replaced them, a private operator, or an IP telephony provider. */
  type: 'area' | 'zone' | 'pstn' | 'ip_telephony';
  name: string;
  districtIds: string[];
  upazilaId: string | null;
  status: 'active' | 'old' | 'unconfirmed';
}

export type PhoneReason = 'empty' | 'characters' | 'country_code' | 'length' | 'prefix';

export interface PhoneResult {
  /** The number has the right form. It says nothing about whether the number is in use. */
  valid: boolean;
  /** Why it is not valid. */
  reason: PhoneReason | null;
  type: 'mobile' | 'landline' | 'ip_telephony' | null;
  /** `+8801XXXXXXXXX` */
  e164: string | null;
  /** `01XXXXXXXXX` */
  national: string | null;
  /** The operator the prefix was given to. People can keep a number when they change operator. */
  originalOperator: string | null;
  area: AreaCode | null;
}

export type PhoneStyle = 'national' | 'international' | 'e164';

const stored = /* @__PURE__ */ lazy(() => open(telecom) as { mobile_prefixes: unknown; area_codes: unknown });
const prefixes = /* @__PURE__ */ lazy(() => readTable<MobilePrefix>(stored().mobile_prefixes));
const codes = /* @__PURE__ */ lazy(() => readTable<AreaCode>(stored().area_codes));
const longestFirst = /* @__PURE__ */ lazy(() => [...codes()].sort((a, b) => b.code.length - a.code.length));

/** The prefixes 010 to 019 and the operator each was given to. */
export function mobilePrefixes(): MobilePrefix[] {
  return [...prefixes()];
}

/** Fixed-line area codes, zones, private operators and IP telephony codes. */
export function areaCodes(): AreaCode[] {
  return [...codes()];
}

/** Lengths a national number (with its leading 0) can have for each kind of code. */
function lengthFits(code: AreaCode, length: number): boolean {
  if (code.type !== 'area') return length === 11;
  return code.code === '02' ? length === 9 || length === 10 : length >= 8 && length <= 11;
}

const fail = (reason: PhoneReason): PhoneResult => ({
  valid: false,
  reason,
  type: null,
  e164: null,
  national: null,
  originalOperator: null,
  area: null,
});

/** Check a phone number and return it in standard forms. Never throws for a string. */
export function parsePhone(value: string): PhoneResult {
  const text = clean(String(value));
  if (!text) return fail('empty');
  if (!/^[( ]*\+?[0-9 ().\u2010-\u2015-]+$/.test(text) || !/[0-9]/.test(text)) return fail('characters');
  let digits = text.replace(/[^0-9]/g, '');
  if (text.includes('+') || digits.startsWith('00')) {
    digits = digits.replace(/^00/, '');
    if (!digits.startsWith('880')) return fail('country_code');
  }
  // 880 1..., 0880 1... and +880 01... are all written.
  digits = digits.replace(/^0?880(?=[0-9])/, '').replace(/^(?!0)/, '0');
  const found = (type: PhoneResult['type'], operator: string | null, area: AreaCode | null): PhoneResult => ({
    valid: true,
    reason: null,
    type,
    e164: `+88${digits}`,
    national: digits,
    originalOperator: operator,
    area,
  });
  if (digits.startsWith('01')) {
    if (digits.length !== 11) return fail('length');
    const prefix = prefixes().find((p) => digits.startsWith(p.prefix));
    return prefix?.status === 'active' ? found('mobile', prefix.operator, null) : fail('prefix');
  }
  const known = longestFirst().filter((c) => digits.startsWith(c.code));
  // Every 096 number is IP telephony, but the list of providers is not complete.
  if (digits.startsWith('096') && !known.length) {
    return digits.length === 11 ? found('ip_telephony', null, null) : fail('length');
  }
  if (!known.length) return fail(digits.length < 8 || digits.length > 11 ? 'length' : 'prefix');
  const area = known.find((c) => lengthFits(c, digits.length));
  if (!area) return fail('length');
  return area.type === 'ip_telephony' ? found('ip_telephony', area.name, area) : found('landline', null, area);
}

/** `formatPhone('+8801700000000')` is `01700-000000`. */
export function formatPhone(value: string, options: { style?: PhoneStyle } = {}): string {
  const { style = 'national' } = options;
  oneOf('style', style, ['national', 'international', 'e164']);
  const { valid, type, national, e164, area } = parsePhone(value);
  if (!valid || !national || !e164) throw new DeshkitError('invalid_argument', 'not a valid Bangladeshi phone number');
  if (style === 'e164') return e164;
  const split = type === 'landline' && area ? area.code.length : 5;
  const [head, tail] = [national.slice(0, split), national.slice(split)];
  return style === 'national' ? `${head}-${tail}` : `+880 ${head.slice(1)}-${tail}`;
}
