/** The tools: what each one takes, what it gives back, and the sentence that goes with it. */
import * as s from '@deshkit/shared';
import * as d from 'deshkit';
import * as z from 'zod';

/** What a tool found, and the same in a sentence or two that an assistant can quote. */
interface Found<T> {
  data: T;
  text: string;
}

export interface Tool {
  name: string;
  title: string;
  description: string;
  input: z.ZodObject;
  /** The fields of the answer. `data_version` and `sources` are added to every answer. */
  output: z.ZodObject;
  run: (input: never) => Found<unknown>;
}

const tool = <I extends z.ZodObject, O extends z.ZodObject>(
  definition: Omit<Tool, 'input' | 'output' | 'run'> & {
    input: I;
    output: O;
    run: (input: z.output<I>) => Found<z.output<O>>;
  },
): Tool => definition as unknown as Tool;

const PAGE = 100;
const FORM_ONLY = 'Only the form was checked: this does not say that the number exists or whose it is.';
const placeId = s.inputs.code.describe('Deshkit id (ds-2019), BBS code (2019) or ISO 3166-2 code (BD-08)');
const level = s.Level.optional();
const digits = z.enum(['latin', 'bangla']).default('latin');
const number = z.union([
  z
    .number()
    .refine((n) => Math.abs(n) <= Number.MAX_SAFE_INTEGER, 'too large to be exact as a number, so give it as text'),
  z.string().max(100),
]);
const cursor = z.string().max(10).optional().describe('next_cursor of the answer before');
const nextCursor = z.string().nullable().describe('Give this as cursor to get the next page. Null on the last page');

const MatchKind = z
  .enum(['exact', 'alias', 'prefix', 'fuzzy'])
  .describe('fuzzy: a close spelling, so check with the user');

const Reason = z.enum(['working_day', 'weekend', 'holiday', 'special_working_day']);
type Reason = z.output<typeof Reason>;

const PlaceShort = z.strictObject({
  id: z.string(),
  level: s.Level,
  name_en: z.string(),
  name_bn: z.string(),
  parents: z.array(s.PlaceRef).describe('The place above it, then the one above that'),
});
const PostOfficeNamed = z.strictObject({
  postcode: z.string(),
  name_en: z.string(),
  thana: z.string().describe('Postal thana. It is a postal area, not always an upazila'),
  district: s.PlaceRef,
  upazila: s.PlaceRef.nullable(),
  city_corporation: s.PlaceRef.nullable(),
  lat: z.number(),
  lon: z.number(),
});

const LEVEL_NAMES: Record<d.Level, string> = {
  division: 'Division',
  district: 'District',
  city_corporation: 'City Corporation',
  upazila: 'Upazila',
  union: 'Union',
};

/** `Savar Upazila (সাভার), Dhaka District`, without a repeated word in `Dhaka North City Corporation`. */
function describe(p: d.Place, parents: d.Place[] = d.parents(p.id)): string {
  const kind = LEVEL_NAMES[p.level];
  const name = p.nameEn.endsWith(kind) ? p.nameEn : `${p.nameEn} ${kind}`;
  const inside = parents.filter((a) => a.level !== 'division' || p.level === 'district');
  return `${name} (${p.nameBn})${inside.map((a) => `, ${a.nameEn} ${LEVEL_NAMES[a.level]}`).join('')}`;
}

function short(p: d.Place): z.output<typeof PlaceShort> {
  return { ...s.placeRef(p), parents: d.parents(p.id).map(s.placeRef) };
}

function named(o: d.PostOffice): z.output<typeof PostOfficeNamed> {
  const ref = (id: string | null): z.output<typeof s.PlaceRef> | null =>
    id === null ? null : s.placeRef(d.getPlace(id));
  return {
    postcode: o.postcode,
    name_en: o.nameEn,
    thana: o.thana,
    district: s.placeRef(d.getPlace(o.districtId)),
    upazila: ref(o.upazilaId),
    city_corporation: ref(o.cityCorporationId),
    lat: o.lat,
    lon: o.lon,
  };
}

/** The same fields for a university, a station and an airport. Fields that a kind does not have are null. */
const Facility = z.strictObject({
  id: z.string(),
  kind: z.enum(['university', 'railway_station', 'metro_station', 'airport']),
  name_en: z.string(),
  name_bn: z.string(),
  district: s.PlaceRef.nullable().describe('Null for a university whose address is not known'),
  upazila_or_city: s.PlaceRef.nullable().describe('The upazila or city corporation. Not known for universities'),
  lat: z.number().nullable(),
  lon: z.number().nullable(),
  university_type: s.UniversityType.nullable(),
  established: z.int().nullable(),
  website: z.string().nullable(),
  iata: z.string().nullable(),
  icao: z.string().nullable(),
  scheduled_service: z.boolean().nullable().describe('For airports: whether airlines fly there on a schedule'),
});
type Facility = z.output<typeof Facility>;

const NOT_THERE = {
  lat: null,
  lon: null,
  university_type: null,
  established: null,
  website: null,
  iata: null,
  icao: null,
  scheduled_service: null,
};
const KINDS: Record<Facility['kind'], [one: string, many: string]> = {
  university: ['university', 'universities'],
  railway_station: ['railway station', 'railway stations'],
  metro_station: ['metro station', 'metro stations'],
  airport: ['airport', 'airports'],
};

function facilities(kind: Facility['kind']): Facility[] {
  const ref = (id: string | null): z.output<typeof s.PlaceRef> | null => (id ? s.placeRef(d.getPlace(id)) : null);
  const start = (x: d.University | d.RailwayStation | d.Airport) => ({
    ...NOT_THERE,
    id: x.id,
    kind,
    name_en: x.nameEn,
    name_bn: x.nameBn,
    district: ref(x.districtId),
  });
  const located = (x: d.RailwayStation | d.Airport) => ({
    ...start(x),
    upazila_or_city: ref(x.upazilaId ?? x.cityCorporationId),
    lat: x.lat,
    lon: x.lon,
  });
  if (kind === 'university') {
    return d.universities().map((u) => ({
      ...start(u),
      upazila_or_city: null,
      university_type: u.type,
      established: u.established,
      website: u.website,
    }));
  }
  if (kind === 'airport') {
    return d
      .airports()
      .map((a) => ({ ...located(a), iata: a.iata, icao: a.icao, scheduled_service: a.scheduledService }));
  }
  const type = kind === 'metro_station' ? 'metro' : 'rail';
  return d.railwayStations().flatMap((x) => (x.type === type ? [located(x)] : []));
}

/** Whether one of the names has every word that was asked for, in any order, or the same letters without spaces. */
function hasWords(x: Facility, query: string): boolean {
  const split = (text: string): string[] =>
    text
      .split(/[\s-]+/)
      .map(d.searchKey)
      .filter(Boolean);
  const asked = split(query);
  return [x.name_en, x.name_bn].some((name) => {
    const words = split(name);
    const inOrder = words.join('').includes(asked.join(''));
    return asked.length > 0 && (inOrder || asked.every((a) => words.some((w) => w.startsWith(a))));
  });
}

function facilityText(x: Facility): string {
  const facts = [
    x.university_type,
    x.established && `since ${x.established}`,
    x.icao && `IATA ${x.iata ?? 'none'}, ICAO ${x.icao}`,
    x.scheduled_service === false && 'no scheduled flights',
    x.district ? `${x.district.name_en} District` : 'district not known',
  ].filter(Boolean);
  return `${x.name_en} (${x.name_bn}): ${facts.join(', ')}`;
}

const people = (n: number): string => n.toLocaleString('en-US');

const officeText = (o: d.PostOffice): string =>
  `${o.postcode} is ${o.nameEn}, ${o.thana}, in ${describe(d.getPlace(o.upazilaId ?? o.cityCorporationId ?? o.districtId))}`;

/** One page of a list. A cursor is the number of rows before the page. */
export function page<T>(rows: T[], from: string | undefined): { rows: T[]; next: string | null } {
  const start = from === undefined ? 0 : /^[0-9]{1,7}$/.test(from) ? Number(from) : Number.NaN;
  if (!(start <= rows.length)) throw new d.DeshkitError('invalid_argument', 'cursor is not one that this list gave');
  const end = start + PAGE;
  return { rows: rows.slice(start, end), next: end < rows.length ? String(end) : null };
}

/** The one value that was given. Two could name different places, and none names no place. */
function only(choices: Record<string, string | undefined>): string {
  const given = Object.values(choices).filter((v) => v !== undefined);
  if (given.length === 1) return given[0] as string;
  throw new d.DeshkitError('invalid_argument', `give one of ${Object.keys(choices).join(', ')}`);
}

/** Why a number is not valid, in words. */
const REASONS: Record<string, string> = {
  empty: 'nothing was given',
  characters: 'it has characters that do not belong in it',
  length: 'it has the wrong number of digits',
  prefix: 'no number in Bangladesh starts like this',
  country_code: 'its country code is not 880',
  leading_zero: 'it starts with a zero',
  birth_year_out_of_range: 'the birth year in it is not possible',
  not_found: 'no post office has it',
};
const because = (reason: string | null): string => REASONS[reason ?? ''] ?? String(reason);

const AREA_NOTES: Record<d.AreaCode['status'], string> = {
  active: '',
  old: ', by its old area code',
  unconfirmed: ', by a list that is not confirmed',
};

/** 999 and 16263 are real numbers, so an assistant must not call them wrong. */
const shortNumber = (value: string): string =>
  /^[0-9]{3,5}$/.test(d.toLatinDigits(value).trim())
    ? ' It can be the short number of a service, such as 999 for emergencies. Those are not covered here.'
    : '';

const DAY_MS = 86_400_000;
/** Whether two dates are the same day or next to each other. */
const near = (a: string, b: string | null): boolean => b !== null && Math.abs(Date.parse(a) - Date.parse(b)) <= DAY_MS;

function inYear(year: string, regionId: string | null): d.Holiday[] {
  try {
    return d.holidays(Number(year), { regionId });
  } catch (error) {
    if (error instanceof d.DeshkitError && error.kind === 'year_not_covered') return [];
    throw error;
  }
}

/** What could make an answer about a working day wrong: the moon, or a holiday of a few districts. */
function doubts(date: string, next: string | null, kind: d.OfficeKind, regionId: string | null): string[] {
  const years = [...new Set([date, next ?? date].map((day) => day.slice(0, 4)))];
  const closing = years.flatMap((year) => inYear(year, regionId)).filter((h) => h.closes.includes(kind));
  // Jumatul Bida is always a Friday, so it does not move by a day.
  const moon = closing
    .filter((h) => h.lunar && h.status === 'scheduled' && h.key !== 'jumatul_bida')
    .filter((h) => near(h.date, date) || near(h.date, next));
  const local = regionId === null ? closing.filter((h) => h.regions.length && h.date === date) : [];
  return [
    ...(moon.length
      ? [
          `This can change by a day, because it depends on the moon: ${moon.map((h) => `${h.nameEn} on ${h.date}`).join('; ')}.`,
        ]
      : []),
    ...local.map((h) => `Closed in ${h.regions.map((r) => d.getPlace(r).nameEn).join(', ')} for ${h.nameEn}.`),
  ];
}

const few = (items: string[], most: number): string =>
  items.length > most ? `${items.slice(0, most).join('; ')}; and ${items.length - most} more` : items.join('; ');

function holidayName(h: d.Holiday): string {
  const notes = [
    h.category === 'general' ? null : `${h.category.replace('_', ' ')} holiday`,
    h.regions.length ? `only in ${h.regions.map((r) => d.getPlace(r).nameEn).join(', ')}` : null,
    h.lunar && h.status === 'scheduled' ? 'depends on the moon and may move' : null,
    h.status === 'cancelled' ? 'cancelled' : null,
    h.status === 'changed' ? `moved from ${h.scheduledDate}` : null,
    h.verified ? null : 'known only from news reports',
  ].filter((n) => n !== null);
  return `${h.nameEn}${notes.length ? ` (${notes.join('; ')})` : ''}`;
}

export const tools: Tool[] = [
  tool({
    name: 'search_places',
    title: 'Search places',
    description:
      'Find divisions, districts, city corporations, upazilas and unions of Bangladesh by name, in Bangla or English. ' +
      'Finds former names (Comilla), short names (CTG) and small spelling mistakes. Start here when you have a name.',
    input: z.strictObject({
      query: s.inputs.query,
      level,
      within_id: s.inputs.code.optional().describe('Only places inside the place with this id'),
      limit: z.int().min(1).max(50).default(10),
    }),
    output: z.strictObject({
      matches: z.array(
        PlaceShort.extend({
          match: MatchKind,
          matched_name: z.string(),
        }),
      ),
    }),
    run: ({ query, level = null, within_id = null, limit }) => {
      const found = d.searchPlaces(query, { level, withinId: within_id, limit });
      const lines = found.map((m) => `${describe(m.place, m.parents)} [${m.place.id}]`);
      const guess = found[0]?.match === 'fuzzy' ? 'No place has exactly this name. Close spellings: ' : '';
      return {
        data: {
          matches: found.map((m) => ({ ...short(m.place), match: m.match, matched_name: m.name })),
        },
        text: found.length ? `${guess}${few(lines, 5)}.` : `No place in Bangladesh matches "${query}".`,
      };
    },
  }),
  tool({
    name: 'get_place',
    title: 'Get a place',
    description:
      'Everything about one place: names, codes, other names, area, centre point, website, the places above it and how ' +
      'many are below. Use search_places first when you only have a name.',
    input: z.strictObject({
      id: placeId.optional(),
      bbs_code: s.inputs.code.optional().describe('Code of the Bangladesh Bureau of Statistics, such as 2019'),
      iso_code: s.inputs.code.optional().describe('ISO 3166-2 code, such as BD-08'),
    }),
    output: z.strictObject({
      place: s.Place,
      parents: z.array(s.PlaceRef),
      children: z.array(z.strictObject({ level: s.Level, count: z.int() })),
    }),
    run: ({ id, bbs_code, iso_code }) => {
      const place = d.getPlace(only({ id, bbs_code, iso_code }));
      const counts = new Map<d.Level, number>();
      for (const child of d.children(place.id)) counts.set(child.level, (counts.get(child.level) ?? 0) + 1);
      const children = [...counts].map(([level, count]) => ({ level, count }));
      const facts = [
        `${describe(place)} has the id ${place.id}`,
        place.bbsCode ? `BBS code ${place.bbsCode}` : null,
        place.isoCode ? `ISO code ${place.isoCode}` : null,
        place.areaSqkm ? `an area of ${place.areaSqkm} sq km` : null,
        ...children.map((c) => `${c.count} ${c.level.replace('_', ' ')}${c.count > 1 ? 's' : ''}`),
      ].filter((f) => f !== null);
      const former = place.aliases.filter((a) => a.kind === 'former').map((a) => a.name);
      const ended = place.replacedBy
        ? ` It no longer exists: it is now part of ${d.getPlace(place.replacedBy).nameEn}.`
        : '';
      return {
        data: { place: d.toPlain(place) as never, parents: d.parents(place.id).map(s.placeRef), children },
        text: `${facts.join(', ')}.${former.length ? ` Formerly ${former.join(', ')}.` : ''}${ended}`,
      };
    },
  }),
  tool({
    name: 'list_children',
    title: 'List places inside a place',
    description:
      'The places inside a division, district or upazila. Without level it gives the ones directly below. ' +
      'With level it gives all of that level, such as every upazila of a division.',
    input: z.strictObject({ id: placeId, level, cursor }),
    output: z.strictObject({ total: z.int(), places: z.array(s.PlaceRef), next_cursor: nextCursor }),
    run: ({ id, level = null, cursor }) => {
      const parent = d.getPlace(id);
      const all = d.children(parent.id, { level });
      const { rows, next } = page(all, cursor);
      const names = rows.map((p) => p.nameEn).join(', ');
      return {
        data: { total: all.length, places: rows.map(s.placeRef), next_cursor: next },
        text: all.length
          ? `${describe(parent)} has ${all.length}: ${names}${next ? ', and more on the next page' : ''}.`
          : `There are no such places in ${describe(parent)}.`,
      };
    },
  }),
  tool({
    name: 'nearest_place',
    title: 'Find the place at a point',
    description:
      'The upazila or city corporation that a point is in, and the one with the nearest centre. With level it gives ' +
      'the district or division instead. Boundaries are right to about 300 metres.',
    input: z.strictObject({ lat: s.inputs.lat, lon: s.inputs.lon, level }),
    output: z.strictObject({
      containing: PlaceShort.nullable().describe('The place the point is in. Null for unions and on some water'),
      nearest: PlaceShort.extend({ distance_km: z.number().describe('To its centre') }),
    }),
    run: ({ lat, lon, level = null }) => {
      const { containing, nearest } = s.locate(lat, lon, level);
      const inside = containing && d.getPlace(containing.place.id);
      const near = d.getPlace(nearest.place.id);
      const text = inside
        ? `The point is in ${describe(inside)}.`
        : `No boundary is known here${level === 'union' ? '' : ', so the point may be outside Bangladesh or on water'}. ` +
          `The nearest centre is ${describe(near)}, ${nearest.distance_km} km away.`;
      return {
        data: { containing: inside && short(inside), nearest: { ...short(near), distance_km: nearest.distance_km } },
        text,
      };
    },
  }),
  tool({
    name: 'lookup_postcode',
    title: 'Look up a postcode',
    description: 'The post office, postal thana, district and upazila or city corporation of a Bangladeshi postcode.',
    input: z.strictObject({ postcode: z.string().max(20).describe('Four digits, such as 1207') }),
    output: z.strictObject({ postcode: z.string(), post_offices: z.array(PostOfficeNamed) }),
    run: ({ postcode }) => {
      const found = d.lookupPostcode(postcode);
      return {
        data: { postcode: found.postcode, post_offices: found.postOffices.map(named) },
        text: `${found.postOffices.map(officeText).join('; ')}.`,
      };
    },
  }),
  tool({
    name: 'search_post_offices',
    title: 'Search post offices',
    description: 'Find a postcode by the name of a post office, thana, upazila or district, in English or Bangla.',
    input: z.strictObject({
      query: s.inputs.query,
      district_id: s.inputs.code.optional().describe('Only this district'),
      limit: z.int().min(1).max(50).default(10),
    }),
    output: z.strictObject({
      matches: z.array(PostOfficeNamed.extend({ match: MatchKind, matched_name: z.string() })),
    }),
    run: ({ query, district_id = null, limit }) => {
      const found = d.searchPostOffices(query, { districtId: district_id, limit });
      const guess = found[0]?.match === 'fuzzy' ? 'No post office has exactly this name. Close spellings: ' : '';
      return {
        data: { matches: found.map((m) => ({ ...named(m.postOffice), match: m.match, matched_name: m.name })) },
        text: found.length
          ? `${guess}${few(
              found.map(({ postOffice: o }) => `${o.postcode} ${o.nameEn}, ${o.thana}`),
              8,
            )}.`
          : `No post office in Bangladesh matches "${query}".`,
      };
    },
  }),
  tool({
    name: 'get_holidays',
    title: 'Get holidays',
    description:
      'Holidays of Bangladesh in a year, from the government and Bangladesh Bank. Optional holidays are for one ' +
      'community, and bank holidays only for banks. Dates that depend on the moon can still move by a day.',
    input: z.strictObject({
      year: s.inputs.year,
      category: s.HolidayCategory.optional().describe('general and executive_order close government offices'),
      region_id: s.inputs.code.optional().describe('A district. Leaves out the holidays of other districts'),
      from: s.inputs.date.optional(),
      to: s.inputs.date.optional(),
    }),
    output: z.strictObject({ year: z.int(), holidays: z.array(s.Holiday) }),
    run: ({ year, category = null, region_id = null, from = null, to = null }) => {
      const found = d.holidays(year, { category, regionId: s.placeId(region_id), start: from, end: to });
      return {
        data: { year, holidays: d.toPlain(found) as never },
        text: found.length
          ? `${found.map((h) => `${h.date} ${holidayName(h)}`).join('; ')}.`
          : `No holidays in ${year} match.`,
      };
    },
  }),
  tool({
    name: 'check_working_day',
    title: 'Check a working day',
    description:
      'Whether government offices or banks in Bangladesh are open on a date, why not, and the next working day. ' +
      'The weekend is Friday and Saturday.',
    input: z.strictObject({
      date: s.inputs.date,
      kind: s.OfficeKind.default('government'),
      region_id: s.inputs.code.optional().describe('A district. The three hill districts have a holiday of their own'),
    }),
    output: z.strictObject({
      date: z.string(),
      weekday: z.string(),
      working: z.boolean(),
      reason: Reason,
      holidays: z.array(s.Holiday).describe('Holidays on this date that close these offices'),
      next_working_day: z.string().nullable().describe('Null when it is after the last year with holiday data'),
      doubts: z.array(z.string()).describe('What can make this answer wrong. Pass it on'),
    }),
    run: ({ date, kind, region_id = null }) => {
      const regionId = s.placeId(region_id);
      const options = { kind, regionId };
      const { gregorian, weekday } = s.bothDates(date);
      const working = d.isWorkingDay(gregorian, options);
      const today = d
        .holidays(Number(gregorian.slice(0, 4)), { start: gregorian, end: gregorian, regionId })
        .filter((h) => h.closes.includes(kind) && (regionId !== null || !h.regions.length));
      const weekend = weekday === 'Friday' || weekday === 'Saturday';
      const reason: Reason = working
        ? weekend || today.length
          ? 'special_working_day'
          : 'working_day'
        : today.length
          ? 'holiday'
          : 'weekend';
      let next: string | null = null;
      try {
        next = d.nextWorkingDay(gregorian, options);
      } catch (error) {
        if (!(error instanceof d.DeshkitError && error.kind === 'year_not_covered')) throw error;
      }
      const unsure = doubts(gregorian, next, kind, regionId);
      const who = kind === 'bank' ? 'Banks' : 'Government offices';
      const why = {
        working_day: 'a normal working day',
        special_working_day: 'open by special order',
        weekend: 'the weekend',
        holiday: today.map(holidayName).join('; '),
      }[reason];
      return {
        data: {
          date: gregorian,
          weekday,
          working,
          reason,
          holidays: d.toPlain(today) as never,
          next_working_day: next,
          doubts: unsure,
        },
        text:
          `${who} are ${working ? 'open' : 'closed'} on ${weekday}, ${gregorian}: ${why}.` +
          `${next ? ` The next working day is ${next}.` : ''}${unsure.map((u) => ` ${u}`).join('')}`,
      };
    },
  }),
  tool({
    name: 'convert_date',
    title: 'Convert a date',
    description:
      'Convert between the Gregorian calendar and the Bangla calendar of Bangladesh, with the weekday and the season. ' +
      'Give either gregorian or bangla. The calendar in India differs by a day on some dates.',
    input: z.strictObject({
      gregorian: s.inputs.date.optional(),
      bangla: z
        .strictObject({
          year: z.int().min(1).max(9999).describe('Bangla year, such as 1433'),
          month: z.int().min(1).max(12).describe('1 is Boishakh, 12 is Chaitra'),
          day: z.int().min(1).max(31),
        })
        .optional(),
      output_lang: s.Lang.default('en').describe('Language of the text. The structured answer always has both'),
    }),
    output: s.BothDates,
    run: ({ gregorian, bangla, output_lang }) => {
      if ((gregorian === undefined) === (bangla === undefined)) {
        throw new d.DeshkitError('invalid_argument', 'give either gregorian or bangla');
      }
      const date = bangla ? d.fromBanglaDate(bangla.year, bangla.month, bangla.day) : (gregorian as string);
      const both = s.bothDates(date);
      const text =
        output_lang === 'en'
          ? `${both.gregorian} is ${both.text_en} in the Bangla calendar of Bangladesh.`
          : `${both.gregorian}: ${both.text_bn}।`;
      const note = both.bangla.exact ? '' : ' Before 1394 BS a printed date can differ by a day or two.';
      return { data: both, text: text + note };
    },
  }),
  tool({
    name: 'format_money',
    title: 'Format taka',
    description: 'Write an amount of Bangladeshi taka with lakh and crore commas, or in words for a cheque.',
    input: z.strictObject({
      amount: number.describe('Such as 1234567.5. Use text for more than 15 digits'),
      style: z
        .enum(['symbol', 'tk', 'bdt', 'words_en', 'words_bn'])
        .default('symbol')
        .describe('৳12,34,567.50, Tk 12,34,567.50, BDT 12,34,567.50, or in words'),
      digits,
    }),
    output: z.strictObject({ text: z.string() }),
    run: ({ amount, style, digits }) => {
      const text =
        style === 'words_en' || style === 'words_bn'
          ? d.amountToWords(amount, { lang: style === 'words_en' ? 'en' : 'bn' })
          : d.formatMoney(amount, { style: style === 'bdt' ? 'code' : style, digits });
      return { data: { text }, text };
    },
  }),
  tool({
    name: 'number_to_words',
    title: 'Write a number in words',
    description: 'Write a whole number in English or Bangla words, with lakh and crore or with million and billion.',
    input: z.strictObject({
      number: number.describe('A whole number. Use text for more than 15 digits'),
      lang: s.Lang.default('en'),
      system: s.NumberSystem.default('south_asian'),
    }),
    output: z.strictObject({ text: z.string() }),
    run: ({ number, lang, system }) => {
      const text = d.numberToWords(number, { lang, system });
      return { data: { text }, text };
    },
  }),
  tool({
    name: 'validate_identifier',
    title: 'Check the form of an identifier',
    description:
      'Check the form of a Bangladeshi phone number, NID, birth registration number, e-TIN, BIN or postcode. It cannot ' +
      'tell whether a number exists or whose it is, except that postcodes are looked up. Nothing is stored or sent.',
    input: z.strictObject({ kind: s.IdentifierKind, value: s.inputs.value }),
    output: s.Identified,
    run: ({ kind, value }) => {
      const { notes, ...rest } = s.identify(kind, value);
      // For phones the library leaves this out, but an assistant should hear it every time.
      const result = { ...rest, notes: rest.valid && kind === 'phone' ? ['format_only' as const, ...notes] : notes };
      const name = {
        phone: 'a phone number',
        nid: 'an NID',
        birth_registration: 'a birth registration number',
        etin: 'an e-TIN',
        bin: 'a BIN',
        postcode: 'a postcode',
      }[kind];
      const text = result.valid
        ? `The form is right for ${name}: ${result.normalized}. ${kind === 'postcode' ? 'It exists.' : FORM_ONLY}`
        : result.reason === 'not_found'
          ? `This has the form of ${name}, but ${because(result.reason)}.`
          : `This does not have the form of ${name}: ${because(result.reason)}.${kind === 'phone' ? shortNumber(value) : ''}`;
      return { data: result, text };
    },
  }),
  tool({
    name: 'phone_info',
    title: 'Read a phone number',
    description:
      'The standard forms of a Bangladeshi phone number, its type, the operator the prefix was given to, and the area ' +
      'of a landline. It cannot tell who has the number or whether it is in use.',
    input: z.strictObject({ number: s.inputs.value }),
    output: z.strictObject({
      valid: z.boolean(),
      reason: z.string().nullable(),
      type: z.enum(['mobile', 'landline', 'ip_telephony']).nullable(),
      e164: z.string().nullable(),
      national: z.string().nullable(),
      international: z.string().nullable(),
      original_operator: z.string().nullable().describe('People can keep a number when they change operator'),
      area: s.AreaCode.nullable(),
    }),
    run: ({ number }) => {
      const found = d.parsePhone(number);
      const international = found.valid ? d.formatPhone(number, { style: 'international' }) : null;
      const { valid, reason, type, e164, national, originalOperator, area } = found;
      const data = { valid, reason, type, e164, national, international, original_operator: originalOperator };
      const details = {
        mobile:
          `a mobile number. Its prefix was given to ${originalOperator ?? 'no operator that is known'}, ` +
          'but people can keep a number when they change operator',
        landline: `a landline number${area ? ` of ${area.name}${AREA_NOTES[area.status]}` : ''}`,
        ip_telephony: `an IP telephony number${area ? AREA_NOTES[area.status] : ''}`,
      };
      return {
        data: { ...data, area: d.toPlain(area) as never },
        text: type
          ? `${international} has the form of ${details[type]}. This does not say that it is in use.`
          : `This is not a valid Bangladeshi phone number: ${because(reason)}.${shortNumber(number)}`,
      };
    },
  }),
  tool({
    name: 'get_population',
    title: 'Get the population',
    description:
      'How many people live in a division, district, upazila or city corporation, as counted in the 2022 census. Give id ' +
      'for one place, or level for all places of that level with the largest first, or both for those inside a place.',
    input: z.strictObject({
      id: placeId.optional(),
      level: z.enum(['division', 'district', 'upazila', 'city_corporation']).optional(),
      cursor,
    }),
    output: z.strictObject({
      total: z.int(),
      places: z.array(
        PlaceShort.extend({ population: s.Population.omit({ place_id: true }).nullable().describe('Null: no figure') }),
      ),
      next_cursor: nextCursor,
    }),
    run: ({ id, level, cursor }) => {
      if (id === undefined && level === undefined) {
        throw new d.DeshkitError('invalid_argument', 'give id, level, or both');
      }
      const one = id === undefined ? null : d.getPlace(id);
      if (one?.level === 'union') {
        throw new d.DeshkitError('invalid_argument', 'there are no figures for unions; ask for its upazila');
      }
      const places = level ? (one ? d.children(one.id, { level }) : d.listPlaces(level)) : one ? [one] : [];
      const all = places
        .map((place) => ({ place, count: d.population(place.id) }))
        .sort((a, b) => (b.count?.population ?? 0) - (a.count?.population ?? 0));
      const { rows, next } = page(all, cursor);
      const figure = ({ place, count }: (typeof all)[number]): string =>
        `${describe(place)}: ${count ? people(count.population) : 'no figure, because it is newer than the census'}`;
      const count = level ? null : all[0]?.count;
      const parts =
        count && count.male !== null && count.female !== null && count.hijra !== null
          ? ` (male ${people(count.male)}, female ${people(count.female)}, hijra ${people(count.hijra)})`
          : '';
      return {
        data: {
          total: all.length,
          places: rows.map(({ place, count }) => ({
            ...short(place),
            population: count && {
              population: count.population,
              male: count.male,
              female: count.female,
              hijra: count.hijra,
              census_year: count.censusYear,
            },
          })),
          next_cursor: next,
        },
        text: all.length
          ? `People in the 2022 census: ${few(rows.map(figure), 10)}${parts}.`
          : `There are no such places in ${one ? describe(one) : 'Bangladesh'}.`,
      };
    },
  }),
  tool({
    name: 'search_facilities',
    title: 'Find universities, stations and airports',
    description:
      'Universities, railway stations, metro stations or airports of Bangladesh, all of them or by name, code or ' +
      'district. It knows the full name of a university, not its short name.',
    input: z.strictObject({
      kind: Facility.shape.kind,
      query: s.inputs.query.optional().describe('Words of the name in English or Bangla, or an airport code'),
      district_id: s.inputs.code.optional().describe('Only this district'),
      cursor,
    }),
    output: z.strictObject({ total: z.int(), matches: z.array(Facility), next_cursor: nextCursor }),
    run: ({ kind, query, district_id, cursor }) => {
      const district = district_id === undefined ? null : d.getPlace(district_id);
      if (district && district.level !== 'district') {
        throw new d.DeshkitError('invalid_argument', 'district_id must be a district');
      }
      const code = query?.trim().toUpperCase();
      const near = facilities(kind).filter((x) => !district || x.district?.id === district.id);
      const byCode = near.filter((x) => code && (x.iata === code || x.icao === code));
      const all = query === undefined ? near : byCode.length ? byCode : near.filter((x) => hasWords(x, query));
      const { rows, next } = page(all, cursor);
      const [one, many] = KINDS[kind];
      const where = district ? ` in ${describe(district)}` : '';
      return {
        data: { total: all.length, matches: rows, next_cursor: next },
        text: all.length
          ? `${all.length} ${all.length === 1 ? one : many}${where}: ${few(rows.map(facilityText), 10)}.`
          : `No ${one}${where} was found${query === undefined ? '' : ` with the name "${query}"`}.${query !== undefined && kind === 'university' ? ' Short names such as BUET are not in the data, so try words of the full name.' : ''}`,
      };
    },
  }),
  tool({
    name: 'list_datasets',
    title: 'List the data',
    description:
      'What data there is, how many records, its version and licence, and when each source was last checked.',
    input: z.strictObject({}),
    output: z.strictObject({
      license: z.string(),
      attribution: z.string().describe('Show this text when you pass the data on'),
      datasets: z.array(z.strictObject({ name: z.string(), summary: z.string(), records: z.int(), uri: z.string() })),
      source_list: z.array(
        z.strictObject({
          name: z.string(),
          url: z.string(),
          licence: z.string(),
          used_for: z.string(),
          checked_at: z.string(),
        }),
      ),
    }),
    run: () => {
      const list = Object.entries(s.datasets).map(([name, { summary, rows }]) => ({
        name,
        summary,
        records: rows().length,
        uri: `deshkit://datasets/${name}`,
      }));
      return {
        data: { license: d.DATA_LICENSE, attribution: d.attribution(), datasets: list, source_list: s.sources },
        text: `Deshkit data ${d.DATA_VERSION}, ${d.DATA_LICENSE}: ${list.map((l) => `${l.records} ${l.name.replaceAll('_', ' ')}`).join(', ')}.`,
      };
    },
  }),
];
