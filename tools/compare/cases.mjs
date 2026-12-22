// Random inputs for every function that takes free input. The same seed always gives the same inputs.
import { listPlaces } from '../../packages/js/src/index.ts';

/** mulberry32, a small random number generator. */
function randomFrom(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const LETTERS = {
  latin: 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ',
  digits: '0123456789০১২৩৪৫৬৭৮৯',
  marks: '-+.,/()\'"%৳$:;_#*!?|\\^&~`@=<>[]{}।',
  spaces: ' \t\n\r\v\f\u001c\u0085\u00a0\u1680\u2003\u2028\u202f\u3000',
  hidden: '\u00ad\u200b\u200c\u200d\u200e\u202c\u2060\ufeff\u180e',
  other: '−–—éÅßØĳŉſİıμПрہ४२２🇧🇩\u0301\u0000\u007f',
};
const BANGLA = Array.from({ length: 128 }, (_, i) => String.fromCharCode(0x0980 + i)).join('');

export function makeCases(count, seed) {
  const random = randomFrom(seed);
  const int = (min, max) => min + Math.floor(random() * (max - min + 1));
  const pick = (list) => list[int(0, list.length - 1)];
  const some = (n, make) => Array.from({ length: n }, make);
  const maybe = (chance, make, otherwise) => (random() < chance ? make() : otherwise);
  const letter = () => {
    const from = pick(['latin', 'digits', 'digits', 'marks', 'spaces', 'hidden', 'other', 'bangla', 'bangla']);
    return pick([...(from === 'bangla' ? BANGLA : LETTERS[from])]);
  };
  const noise = (max = 12) => some(int(0, max), letter).join('');
  /** Change a few characters of a text. */
  const damage = (text) => {
    const out = [...String(text)];
    for (let i = int(0, 3); i > 0; i--) {
      const at = int(0, out.length);
      const how = int(0, 3);
      if (how === 0) out.splice(at, 1);
      else if (how === 1) out.splice(at, 0, letter());
      else if (how === 2) out.splice(at, 1, letter());
      else out.splice(at, 2, out[at + 1] ?? '', out[at] ?? '');
    }
    return out.join('');
  };
  const digits = (n) => some(n, () => pick([...'0123456789'])).join('');
  const bangla = (text) => text.replace(/[0-9]/g, (d) => String.fromCharCode(0x09e6 + Number(d)));
  const spaced = (text) => [...text].map((c) => c + maybe(0.15, () => pick([' ', '-', '–', '\u00a0']), '')).join('');

  const number = () => {
    const kind = int(0, 7);
    if (kind === 0) return int(-1000, 1000);
    if (kind === 1) return int(-(2 ** 50), 2 ** 50);
    if (kind === 2) return int(-1e6, 1e6) / pick([2, 4, 8, 10, 100, 200, 1000]);
    if (kind === 3) return (random() - 0.5) * 10 ** int(-12, 25);
    if (kind === 4) return damage(digits(int(1, 25)));
    if (kind === 5) return `${pick(['', '-', '+'])}${digits(int(1, 22))}.${digits(int(1, 22))}`;
    if (kind === 6) return bangla(int(0, 1e12).toLocaleString(pick(['en-IN', 'en-US'])));
    return noise(6);
  };
  const date = () => {
    const year = String(maybe(0.7, () => int(2019, 2028), int(1, 9999))).padStart(4, '0');
    const text = `${year}-${String(int(1, 12)).padStart(2, '0')}-${String(int(1, 31)).padStart(2, '0')}`;
    return maybe(0.05, () => damage(text), text);
  };
  const places = ['division', 'district', 'city_corporation', 'upazila', 'union'].flatMap((l) => listPlaces(l));
  const place = () => pick(places);
  const name = () => {
    const p = place();
    return pick([p.nameEn, p.nameEn.toUpperCase(), p.nameBn, ...p.aliases.map((a) => a.name)]);
  };
  const query = () => pick([name, () => damage(name()), () => name().slice(0, int(1, 5)), () => noise(8)])();
  const level = () => pick(['division', 'district', 'city_corporation', 'upazila', 'union']);
  const region = () => pick([pick(places.slice(0, 80)).id, place().id, 'nowhere']);
  const phone = () => {
    const national = pick([
      () => `01${digits(9)}`,
      () => `0${digits(int(6, 11))}`,
      () => `096${digits(8)}`,
      () => `02${digits(int(6, 9))}`,
    ])();
    const full = pick([national, `+88${national}`, `88${national}`, `0088${national}`, national.slice(1)]);
    return pick([full, spaced(full), bangla(full), damage(full), noise()]);
  };
  const idNumber = () => {
    const long = pick([10, 12, 13, 17, 17, int(1, 20)]);
    const text = long === 17 ? `${int(1890, 2030)}${digits(13)}` : digits(long);
    return pick([text, spaced(text), bangla(text), damage(text), noise()]);
  };
  const working = () => ({
    kind: pick(['government', 'bank']),
    ...maybe(0.4, () => ({ region_id: region() }), {}),
  });

  const make = {
    to_bangla_date: () => ({ date: date() }),
    from_bangla_date: () => ({ year: int(-1, 9500), month: int(0, 13), day: int(0, 32) }),
    format_bangla_date: () => ({ date: date(), lang: pick(['bn', 'en']), weekday: random() < 0.5 }),
    format_number: () => ({
      value: number(),
      decimals: maybe(0.7, () => int(0, 20), null),
      digits: pick(['latin', 'bangla']),
      system: pick(['south_asian', 'international']),
      rounding: pick(['half_up', 'half_even']),
    }),
    format_money: () => ({ amount: number(), style: pick(['symbol', 'tk', 'code']) }),
    parse_number: () => ({ value: String(number()) }),
    number_to_words: () => ({ n: number(), lang: pick(['en', 'bn']), style: pick(['formal', 'common']) }),
    amount_to_words: () => ({ amount: number(), lang: pick(['en', 'bn']), style: pick(['formal', 'common']) }),
    to_bangla_digits: () => ({ value: noise() }),
    to_latin_digits: () => ({ value: noise() }),
    normalize_bangla: () => ({ value: noise(30) }),
    is_bangla: () => ({ value: noise() }),
    search_key: () => ({ value: pick([name(), noise(20)]) }),
    get_place: () => {
      const { id, bbsCode, isoCode } = place();
      return { code: pick([id, damage(id), id.toUpperCase(), bbsCode ?? id, isoCode ?? id, noise()]) };
    },
    children: () => ({ id: place().id, level: maybe(0.5, level, null) }),
    parents: () => ({ id: place().id }),
    search_places: () => ({
      query: query(),
      level: maybe(0.3, level, null),
      within_id: maybe(0.2, () => place().id, null),
      limit: int(1, 20),
    }),
    nearest_place: () => ({ lat: 20 + random() * 7.2, lon: 87.5 + random() * 5.6, level: maybe(0.5, level, null) }),
    lookup_postcode: () => ({ code: pick([digits(4), bangla(digits(4)), noise(5)]) }),
    search_post_offices: () => ({ query: pick([query(), digits(int(1, 4))]), limit: int(1, 20) }),
    parse_phone: () => ({ value: phone() }),
    format_phone: () => ({ value: phone(), style: pick(['national', 'international', 'e164']) }),
    validate_nid: () => ({ value: idNumber() }),
    validate_birth_registration: () => ({ value: idNumber() }),
    validate_etin: () => ({ value: idNumber() }),
    validate_bin: () => ({ value: idNumber() }),
    validate_postcode: () => ({ value: pick([digits(4), noise(5)]) }),
    holidays: () => ({ year: int(2018, 2029), region_id: maybe(0.5, region, null), include_cancelled: random() < 0.5 }),
    is_holiday: () => ({ date: date(), ...working() }),
    is_working_day: () => ({ date: date(), ...working() }),
    next_working_day: () => ({ date: date(), ...working() }),
    add_working_days: () => ({ date: date(), days: int(-300, 300), ...working() }),
  };
  return Object.entries(make).flatMap(([fn, args]) => some(count, () => ({ id: '', fn, args: args() })));
}
