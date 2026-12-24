import { readFileSync } from 'node:fs';
import * as fc from 'fast-check';
import { afterEach, describe, expect, it } from 'vitest';
import * as d from '../src/index.ts';

const kind = (fn: () => unknown): string => {
  try {
    fn();
  } catch (e) {
    return e instanceof d.DeshkitError ? e.kind : String(e);
  }
  return 'nothing thrown';
};

describe('calendar', () => {
  const zone = process.env.TZ;
  afterEach(() => {
    if (zone === undefined) delete process.env.TZ;
    else process.env.TZ = zone;
  });

  it('gives every day from 1900 to 2200 back', () => {
    let last = '';
    for (let t = Date.UTC(1900, 0, 1); t <= Date.UTC(2200, 11, 31); t += 86_400_000) {
      const iso = new Date(t).toISOString().slice(0, 10);
      const { year, month, day } = d.toBanglaDate(iso);
      if (d.fromBanglaDate(year, month, day) !== iso) throw new Error(iso);
      const key = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      if (key <= last) throw new Error(`${iso} is not after the day before`);
      last = key;
    }
  });

  it.each(['UTC', 'Asia/Dhaka', 'America/New_York'])('uses the local calendar date of a Date in %s', (tz) => {
    process.env.TZ = tz;
    expect(d.formatBanglaDate(new Date(2026, 11, 16, 0, 1), { lang: 'en' })).toBe('1 Poush 1433');
    expect(d.formatBanglaDate(new Date(2026, 11, 16, 23, 59), { lang: 'en' })).toBe('1 Poush 1433');
    expect(d.isHoliday(new Date(2026, 11, 16, 23, 59))).toBe(true);
  });

  it('refuses what is not a date', () => {
    expect(kind(() => d.toBanglaDate(new Date(Number.NaN)))).toBe('invalid_date');
    expect(kind(() => d.toBanglaDate(undefined as unknown as string))).toBe('invalid_date');
    expect(kind(() => d.season(1.5))).toBe('invalid_argument');
  });
});

describe('numbers', () => {
  it('groups like Intl does for India and rounds the same way', () => {
    const decimal = fc.tuple(fc.bigInt(-(10n ** 25n), 10n ** 25n), fc.integer({ min: 0, max: 10 ** 9 }));
    fc.assert(
      fc.property(decimal, fc.integer({ min: 0, max: 12 }), ([whole, part], decimals) => {
        const text = `${whole}.${part}` as `${number}`;
        const options = { minimumFractionDigits: decimals, maximumFractionDigits: decimals };
        const latin = new Intl.NumberFormat('en-IN', { ...options, signDisplay: 'negative' });
        const bangla = new Intl.NumberFormat('bn-BD', { ...options, signDisplay: 'negative' });
        expect(d.formatNumber(text, { decimals })).toBe(latin.format(text));
        expect(d.formatNumber(text, { decimals, digits: 'bangla' })).toBe(bangla.format(text));
      }),
    );
  });

  it('reads back what it writes', () => {
    fc.assert(
      fc.property(
        fc.oneof(fc.integer(), fc.double({ noNaN: true, min: -9e15, max: 9e15 })),
        fc.constantFrom('latin' as const, 'bangla' as const),
        fc.constantFrom('south_asian' as const, 'international' as const),
        (n, digits, system) => {
          expect(d.parseNumber(d.formatNumber(n, { digits, system }))).toBe(n === 0 ? 0 : n);
        },
      ),
    );
  });

  it('takes bigints, and refuses what is not a number', () => {
    expect(d.formatNumber(12345678901234567890n)).toBe('1,23,45,67,89,01,23,45,67,890');
    for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, null, undefined, true, {}, []]) {
      expect(kind(() => d.formatNumber(bad as number))).toBe('invalid_number');
    }
    expect(kind(() => d.formatNumber(1, { decimals: 1.5 }))).toBe('invalid_argument');
    expect(kind(() => d.parseNumber(5 as unknown as string))).toBe('invalid_argument');
  });
});

describe('phones and ID numbers', () => {
  const anything = fc.oneof(
    fc.string({ unit: 'binary' }),
    fc.string({ unit: 'grapheme' }),
    fc.stringMatching(/^[+0-9 -]*$/),
  );
  const validators = [
    d.validateNid,
    d.validateBirthRegistration,
    d.validateEtin,
    d.validateBin,
    d.validatePostcode,
    d.parsePhone,
  ];

  it.each(validators.map((v) => [v.name, v] as const))('%s never throws', (_, validate) => {
    fc.assert(
      fc.property(anything, (text) => {
        const { valid, reason } = validate(text);
        expect(valid).toBe(reason === null);
      }),
    );
  });

  it('gives the same number for each standard form', () => {
    fc.assert(
      fc.property(fc.stringMatching(/^01[3-9][0-9]{8}$/), (number) => {
        for (const style of ['national', 'international', 'e164'] as const) {
          expect(d.parsePhone(d.formatPhone(number, { style })).national).toBe(number);
        }
      }),
    );
  });
});

describe('places', () => {
  const levels = ['division', 'district', 'city_corporation', 'upazila', 'union'] as const;
  const places = levels.flatMap((l) => d.listPlaces(l));

  it('finds every place by its id, its code and its own names', () => {
    for (const place of places) {
      expect(d.getPlace(place.id)).toBe(place);
      if (place.bbsCode) expect(d.getPlace(place.bbsCode)).toBe(place);
    }
    for (const place of places.filter((_, i) => i % 40 === 0)) {
      for (const name of [place.nameEn, place.nameBn, ...place.aliases.map((a) => a.name)]) {
        const found = d.searchPlaces(name, { level: place.level, limit: 100 });
        expect(
          found.some((f) => f.place === place && f.match !== 'fuzzy'),
          `${place.id} ${name}`,
        ).toBe(true);
      }
    }
  });

  it('cannot be changed by the caller', () => {
    const place = d.getPlace('ds-2019');
    expect(() => {
      (place as { nameEn: string }).nameEn = 'x';
    }).toThrow(TypeError);
    d.children('dv-60').pop();
    expect(d.children('dv-60')).toHaveLength(4);
    d.listPlaces('division').pop();
    expect(d.listPlaces('division')).toHaveLength(8);
  });

  it('keeps unions out of the light entry point', async () => {
    const light = await import('../src/geo/index.ts');
    expect(light.listPlaces('union')).toEqual([]);
    expect(light.searchPlaces('Cumilla')[0]?.place.id).toBe('ds-2019');
    expect(light.parents('ds-2019')[0]?.id).toBe('dv-20');
    expect(light.children('dv-20', { level: 'district' })).toHaveLength(11);
    expect(light.nearestPlace(23.78, 90.41).place.id).toBe('cc-30262500');
    expect(() => light.getPlace('un-20194095')).toThrow('deshkit/geo/full');
    expect(kind(() => light.nearestPlace(23.78, 90.41, { level: 'union' }))).toBe('not_found');
  });

  it('answers any search text', () => {
    fc.assert(
      fc.property(fc.string({ unit: 'binary', maxLength: 50 }), (text) => {
        expect(d.searchPlaces(text, { limit: 3 }).length).toBeLessThanOrEqual(3);
        expect(d.searchPostOffices(text, { limit: 3 }).length).toBeLessThanOrEqual(3);
      }),
      { numRuns: 60 },
    );
    expect(kind(() => d.searchPlaces(5 as unknown as string))).toBe('invalid_argument');
  });
});

it('adds and takes away working days', () => {
  const day = fc
    .integer({ min: 0, max: 1800 })
    .map((n) => new Date(Date.UTC(2021, 0, 1 + n)).toISOString().slice(0, 10));
  fc.assert(
    fc.property(
      day,
      fc.integer({ min: 1, max: 60 }),
      fc.constantFrom('government' as const, 'bank' as const),
      (date, n, kind) => {
        const later = d.addWorkingDays(date, n, { kind });
        expect(d.isWorkingDay(later, { kind })).toBe(true);
        if (d.isWorkingDay(date, { kind })) expect(d.addWorkingDays(later, -n, { kind })).toBe(date);
      },
    ),
  );
  expect(kind(() => d.addWorkingDays('2026-01-01', 1.5))).toBe('invalid_argument');
});

it('says where the data is from', () => {
  const version = readFileSync(new URL('../../../data/VERSION', import.meta.url), 'utf8').trim();
  expect(d.DATA_VERSION).toBe(version);
  expect(d.DATA_LICENSE).toBe('CC-BY-4.0');
  expect(d.attribution()).toMatch(/OCHA|HDX/);
  expect(d.banks()).toHaveLength(63);
});

it('has a figure for every place that is as old as the census', () => {
  const levels: d.Level[] = ['division', 'district', 'upazila', 'city_corporation'];
  const without = levels.flatMap((l) => d.listPlaces(l)).filter((p) => d.population(p.id) === null);
  expect(without.map((p) => p.nameEn)).toEqual(['Ruhia', 'Bhulli']);
  const people = (level: d.Level) => d.listPlaces(level).reduce((n, p) => n + (d.population(p.id)?.population ?? 0), 0);
  expect([people('division'), people('district')]).toEqual([165158616, 165158616]);
});

it('puts every university, station and airport in a place that exists', () => {
  for (const place of [...d.railwayStations(), ...d.airports()]) {
    expect(d.parents(place.upazilaId ?? place.cityCorporationId ?? '')[0]?.id).toBe(place.districtId);
  }
  expect([d.universities().length, d.railwayStations().length, d.airports().length]).toEqual([175, 510, 15]);
  const none = d.universities().filter((u) => u.districtId === null);
  expect(none.map((u) => u.id)).toEqual([
    'uv-microland-university-of-science-and-technology',
    'uv-rupayan-a-k-m-shamsuzzoha-university',
  ]);
  d.airports().length = 0;
  expect(d.airports()).toHaveLength(15);
});
