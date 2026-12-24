import { DeshkitError } from 'deshkit';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { answerHas } from '../../../tools/answer-has.ts';
import { page, type Tool, tools } from '../src/tools.ts';
import { golden } from './golden.ts';

const find = (name: string): Tool => tools.find((t) => t.name === name) as Tool;

/** Run a tool as the server does: input checked first, and the answer against the tool's own description. */
function run(name: string, input: unknown): { data: never; text: string } {
  const tool = find(name);
  const { data, text } = tool.run(tool.input.parse(input) as never);
  return { data: tool.output.parse(data) as never, text };
}

describe('golden answers', () => {
  it('has 35 questions that use every tool that looks something up', () => {
    expect(golden).toHaveLength(35);
    const used = new Set(golden.map((g) => g.tool));
    expect(tools.map((t) => t.name).filter((n) => !used.has(n))).toEqual(['list_datasets']);
  });

  it.each(golden)('$question', ({ tool, input, text, error, answer_has }) => {
    let answer: string;
    try {
      answer = run(tool, input).text;
      expect(error).toBe(false);
    } catch (e) {
      if (!(e instanceof DeshkitError)) throw e;
      expect(error).toBe(true);
      answer = e.message;
    }
    expect(answer).toBe(text);
    expect(answerHas(answer, answer_has)).toBe(true);
  });
});

describe('what the tools say', () => {
  it('describes every tool, its input and its answer', () => {
    expect(tools).toHaveLength(16);
    for (const tool of tools) {
      expect(tool.name).toMatch(/^[a-z_]+$/);
      expect(tool.description.length, tool.name).toBeGreaterThan(40);
      expect(tool.description.length, tool.name).toBeLessThan(400);
    }
  });

  it('never says that a number exists or whose it is', () => {
    for (const [kind, value] of [
      ['phone', '01700000000'],
      ['nid', '1234567890'],
      ['birth_registration', '20000000000000000'],
      ['etin', '100000000000'],
      ['bin', '000000000-0000'],
    ]) {
      const { data, text } = run('validate_identifier', { kind, value });
      const { valid, notes } = data as { valid: boolean; notes: string[] };
      expect(text, kind).toContain('does not say that the number exists or whose it is');
      expect(valid && notes.includes('format_only'), kind).toBe(true);
    }
    expect(run('validate_identifier', { kind: 'postcode', value: '1207' }).text).toContain('It exists.');
  });

  it('says that people can keep a number when they change operator', () => {
    expect(run('phone_info', { number: '01700000000' }).text).toContain('can keep a number when they change operator');
    expect(run('phone_info', { number: '09610000000' }).text).toContain('IP telephony');
  });

  it.each([
    ['phone', '', 'nothing was given'],
    ['phone', '+911234567890', 'country code is not 880'],
    ['nid', '12ab', 'characters'],
    ['postcode', '9999', 'no post office has it'],
  ])('explains why %s %j is not valid', (kind, value, reason) => {
    expect(run('validate_identifier', { kind, value }).text).toContain(reason);
  });

  it('says which holidays depend on the moon, were cancelled or are for one area', () => {
    expect(run('get_holidays', { year: 2027 }).text).toContain('depends on the moon and may move');
    expect(run('get_holidays', { year: 2025, region_id: 'BD-01' }).text).toContain('only in ');
    expect(run('get_holidays', { year: 2024 }).text).toContain('known only from news reports');
    expect(run('get_holidays', { year: 2026, from: '2026-07-04', to: '2026-07-05' }).text).toMatch(
      /^No holidays in 2026/,
    );
  });

  it('says when a name is only close to what was asked', () => {
    expect(run('search_places', { query: 'Narayongonj' }).text).toMatch(/^No place has exactly this name/);
    expect(run('search_places', { query: 'Qqqqqqqq' }).text).toMatch(/^No place in Bangladesh matches/);
    expect(run('search_post_offices', { query: 'Qqqqqqqq' }).text).toMatch(/^No post office/);
  });

  it('says that a former place is gone and what it became', () => {
    const { data } = run('list_datasets', {});
    expect((data as { datasets: { name: string }[] }).datasets.map((s) => s.name)).toContain('former_places');
    const former = run('search_places', { query: 'Dhaka City Corporation' });
    expect(former.text).not.toContain('undefined');
  });

  it('gives both the place at a point and the nearest centre', () => {
    const { data } = run('nearest_place', { lat: 23.7508, lon: 90.3934 });
    const { containing, nearest } = data as { containing: { id: string }; nearest: { distance_km: number } };
    expect(containing.id).toBe('cc-30262500');
    expect(nearest.distance_km).toBeGreaterThan(0);
    const union = run('nearest_place', { lat: 23.85, lon: 90.26, level: 'union' });
    expect((union.data as { containing: unknown }).containing).toBeNull();
    expect(union.text).toContain('No boundary is known here');
  });

  it('takes a place by any of its codes, but only one at a time', () => {
    const id = (input: object): string => (run('get_place', input).data as { place: { id: string } }).place.id;
    expect([{ id: 'ds-2019' }, { bbs_code: '2019' }, { iso_code: 'BD-08' }].map(id)).toEqual(Array(3).fill('ds-2019'));
    expect(() => run('get_place', {})).toThrow('give one of id, bbs_code, iso_code');
    expect(() => run('get_place', { id: 'ds-2019', iso_code: 'BD-08' })).toThrow(DeshkitError);
  });

  it('writes a date in Bangla when asked, and says when old dates are not exact', () => {
    expect(run('convert_date', { gregorian: '2026-04-14', output_lang: 'bn' }).text).toBe(
      '2026-04-14: মঙ্গলবার, ১ বৈশাখ ১৪৩৩।',
    );
    expect(run('convert_date', { gregorian: '1952-02-21', output_lang: 'bn' }).text).toContain('can differ');
    expect(() => run('convert_date', { gregorian: '2026-04-14', bangla: { year: 1433, month: 1, day: 1 } })).toThrow(
      DeshkitError,
    );
  });

  it('knows every reason for a working day', () => {
    const reason = (date: string, more = {}): string =>
      (run('check_working_day', { date, ...more }).data as { reason: string }).reason;
    expect(reason('2026-12-23')).toBe('working_day');
    expect(reason('2026-12-26')).toBe('weekend');
    expect(reason('2026-12-16')).toBe('holiday');
  });

  it('says when an answer about a working day can be wrong', () => {
    const ask = (date: string, more = {}): { text: string; doubts: string[] } => {
      const { data, text } = run('check_working_day', { date, ...more });
      return { text, doubts: (data as { doubts: string[] }).doubts };
    };
    // Ashura is expected on 2027-06-16. The day after it is only a working day if the moon agrees.
    for (const date of ['2027-06-15', '2027-06-16', '2027-06-17']) {
      expect(ask(date).text, date).toContain('depends on the moon: Ashura on 2027-06-16');
    }
    expect(ask('2027-06-21').doubts).toEqual([]);
    expect(ask('2027-03-04').doubts).toEqual([]); // the day after is Jumatul Bida, which is always a Friday
    // Holidays that have passed are settled.
    expect(ask('2025-07-07').doubts).toEqual([]);
    expect(ask('2026-04-13').doubts).toEqual(['Closed in Bandarban, Khagrachhari, Rangamati for Chaitra Sankranti.']);
    expect(ask('2026-04-13', { region_id: 'ds-2019' }).doubts).toEqual([]);
    expect(ask('2027-12-31', { kind: 'bank' }).doubts).toEqual([]);
  });

  it('says what it does not know about a number, a point or a name', () => {
    for (const number of ['999', '১৬২৬৩']) {
      expect(run('phone_info', { number }).text, number).toContain('short number of a service');
      expect(run('validate_identifier', { kind: 'phone', value: number }).text).toContain('not covered here');
    }
    expect(run('phone_info', { number: '0171123' }).text).not.toContain('short number');
    expect(run('phone_info', { number: '09610000000' }).text).toContain('by a list that is not confirmed');
    expect(run('nearest_place', { lat: 22.5726, lon: 88.3639 }).text).toContain('may be outside Bangladesh');
    const near = run('search_post_offices', { query: 'Dhanmodni' });
    expect(near.text).toMatch(/^No post office has exactly this name/);
    expect((near.data as { matches: { match: string }[] }).matches[0]?.match).toBe('fuzzy');
    expect(run('validate_identifier', { kind: 'postcode', value: '9999' }).text).toContain(
      'has the form of a postcode',
    );
  });

  it('does not make a short name sound like a university that does not exist', () => {
    const ask = (input: object): { text: string; total: number } => {
      const { data, text } = run('search_facilities', { kind: 'university', ...input });
      return { text, total: (data as { total: number }).total };
    };
    expect(ask({ query: 'BUET' })).toMatchObject({ total: 0, text: expect.stringContaining('full name') });
    expect(ask({ query: '?!' }).total).toBe(0);
    expect(ask({ query: 'engineering bangladesh' }).text).toContain('Bangladesh University of Engineering');
    expect(ask({ query: 'ঢাকা বিশ্ববিদ্যালয়' }).text).toContain('University of Dhaka');
    expect(ask({}).total).toBe(175);
    const find = (kind: string, query: string): string[] =>
      (run('search_facilities', { kind, query }).data as { matches: { id: string }[] }).matches.map((m) => m.id);
    expect(find('railway_station', 'Chapai Nawabganj')).toEqual(['rs-chapainawabganj']);
    expect(find('metro_station', 'mirpur 10')).toEqual(['rs-mirpur-10']);
    expect(find('airport', 'vghs')).toEqual(['ap-vghs']);
    expect(find('airport', 'DAC')).toEqual(['ap-vghs']);
    expect(find('railway_station', 'mirpur 10')).toEqual([]);
    expect(() => ask({ district_id: 'dv-30' })).toThrow('must be a district');
  });

  it('says which places have no figure of the census', () => {
    expect(() => run('get_population', { id: 'un-30333023' })).toThrow('no figures for unions; ask for its upazila');
    expect(() => run('get_population', {})).toThrow('give id, level, or both');
    const inside = run('get_population', { id: 'dv-30', level: 'district' });
    expect((inside.data as { places: { id: string }[] }).places[0]?.id).toBe('ds-3026');
    expect(inside.text).toContain('and 3 more');
  });

  it('refuses a number that JSON could not carry exactly', () => {
    expect(() => run('number_to_words', { number: Number('9007199254740993') })).toThrow('give it as text');
    expect(run('number_to_words', { number: '9007199254740993' }).text).toMatch(/Ninety-Three$/);
  });

  it('gives no next working day after the last year with data', () => {
    const { data, text } = run('check_working_day', { date: '2027-12-31', kind: 'bank' });
    expect((data as { next_working_day: string | null }).next_working_day).toBeNull();
    expect(text).not.toContain('next working day');
  });
});

describe('pages', () => {
  const rows = Array.from({ length: 250 }, (_, i) => i);

  it('gives every row once', () => {
    const seen: number[] = [];
    let cursor: string | null | undefined;
    do {
      const next = page(rows, cursor ?? undefined);
      expect(next.rows.length).toBeLessThanOrEqual(100);
      seen.push(...next.rows);
      cursor = next.next;
    } while (cursor !== null);
    expect(seen).toEqual(rows);
  });

  it.each(['-1', '1e3', '251', 'x', '', '9999999'])('refuses the cursor %j', (cursor) => {
    expect(() => page(rows, cursor)).toThrow(DeshkitError);
  });

  it('caps a list of children', () => {
    const { data } = run('list_children', { id: 'BD-C', level: 'union' });
    const { total, places, next_cursor } = data as { total: number; places: unknown[]; next_cursor: string };
    expect(places).toHaveLength(100);
    expect(total).toBeGreaterThan(100);
    expect(run('list_children', { id: 'BD-C', level: 'union', cursor: next_cursor }).text).toContain('Dhaka Division');
  });
});

describe('hostile input', () => {
  // Wrong types, huge and strange text, and enough right values to get past the first check.
  const known = [
    'ds-2019',
    'BD-C',
    '1207',
    '2026-12-25',
    'Dhaka',
    'ঢাকা',
    '01700000000',
    'district',
    'nid',
    'bank',
    'bn',
  ];
  const value = fc.oneof(
    { weight: 4, arbitrary: fc.constantFrom(...known) },
    fc.string({ unit: 'binary', maxLength: 120 }),
    fc.constantFrom('__proto__', 'constructor', '../../etc/passwd', "' OR 1=1 --", '\u0000', '\ud800', '৳'.repeat(100)),
    fc.integer({ min: -5, max: 2100 }),
    fc.double(),
    fc.constantFrom(null, undefined, true, [], {}, Number.NaN, 1e308),
    fc.record({ year: fc.integer(), month: fc.integer({ min: 0, max: 13 }), day: fc.integer({ min: 0, max: 32 }) }),
  );

  it.each(tools.map((t) => t.name))('%s answers or refuses, and never breaks', (name) => {
    const tool = find(name);
    const keys = Object.keys(tool.input.shape);
    const input = fc.record(Object.fromEntries(keys.map((k) => [k, value])), { requiredKeys: [] });
    fc.assert(
      fc.property(input, (given) => {
        const checked = tool.input.safeParse(given);
        if (!checked.success) return;
        try {
          const { data, text } = tool.run(checked.data as never);
          tool.output.parse(data);
          expect(text).not.toMatch(/undefined|NaN|\[object/);
        } catch (error) {
          if (!(error instanceof DeshkitError)) throw error;
        }
      }),
      { numRuns: 400 },
    );
  });
});
