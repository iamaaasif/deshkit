/**
 * Every address of the API. The server, the static files, the OpenAPI document and the contract tests all come from
 * this one table. A route with `every` is also written as static files, one for each set of path parameters.
 */
import * as s from '@deshkit/shared';
import * as d from 'deshkit';
import * as z from 'zod';

export interface Route {
  method: 'get' | 'post';
  /** With `{name}` for path parameters. */
  path: string;
  id: string;
  summary: string;
  params?: z.ZodObject;
  query?: z.ZodObject;
  body?: z.ZodType;
  /** The shape of `data` in the answer. */
  data: z.ZodType;
  answer: (input: never) => unknown;
  every?: () => Record<string, string>[];
}

interface Schemas {
  params?: z.ZodObject;
  query?: z.ZodObject;
  body?: z.ZodType;
}
type Input<S extends Schemas> = {
  [K in keyof S]: S[K] extends z.ZodType ? z.output<S[K]> : never;
};

/** One route, with the input of `answer` typed by its schemas. */
const route = <S extends Schemas>(
  definition: Omit<Route, 'method' | keyof Schemas | 'answer'> & {
    method?: 'get' | 'post';
    takes?: S;
    answer: (input: Input<S>) => unknown;
  },
): Route => {
  const { takes, method = 'get', ...rest } = definition;
  return { method, ...takes, ...rest } as Route;
};

const once = (): Record<string, string>[] => [{}];
const plainAll = (rows: object[]): unknown => rows.map(d.toPlain);

const LEVELS: [path: string, level: d.Level, one: string, many: string][] = [
  ['divisions', 'division', 'division', 'divisions'],
  ['districts', 'district', 'district', 'districts'],
  ['city-corporations', 'city_corporation', 'city corporation', 'city corporations'],
  ['upazilas', 'upazila', 'upazila', 'upazilas'],
  ['unions', 'union', 'union', 'unions'],
];
const BELOW: [path: string, level: d.Level, below: string, belowLevel: d.Level][] = [
  ['divisions', 'division', 'districts', 'district'],
  ['districts', 'district', 'upazilas', 'upazila'],
  ['districts', 'district', 'city-corporations', 'city_corporation'],
  ['upazilas', 'upazila', 'unions', 'union'],
];
/** The levels that the census has figures for. */
const COUNTED: d.Level[] = ['division', 'district', 'upazila', 'city_corporation'];
const ofDistrict = s.inputs.code.optional().describe('Only this district');
const idParam = z.strictObject({ id: s.inputs.code.describe('Deshkit id, such as ds-2019') });
const idsOf = (level: d.Level) => () => d.listPlaces(level, { includeFormer: true }).map((p) => ({ id: p.id }));
const operation = (...words: string[]): string =>
  words
    .join('-')
    .replace(/[ -]+(.)/g, (_, c: string) => c.toUpperCase())
    .replace(/^./, (c) => c.toLowerCase());

function ofLevel(id: string, level: d.Level): d.Place {
  const place = d.getPlace(id);
  if (place.level !== level) throw new d.DeshkitError('not_found', `${place.id} is not of the level ${level}`);
  return place;
}

/** The years that have a static file for each month. The server answers for every year. */
export const CALENDAR_YEARS = { first: 1971, last: 2050 };

function calendarYears(): Record<string, string>[] {
  const out = [];
  for (let year = CALENDAR_YEARS.first; year <= CALENDAR_YEARS.last; year++) {
    for (let month = 1; month <= 12; month++) out.push({ year: String(year), month: String(month).padStart(2, '0') });
  }
  return out;
}

const Meta = z.strictObject({
  data_version: z.string(),
  data_license: z.string(),
  attribution: z.string().describe('Show this text when you pass the data on'),
  country: z.record(z.string(), z.unknown()),
  currency: z.record(z.string(), z.unknown()),
});
const Index = z.strictObject({
  data_version: z.string(),
  license: z.string(),
  attribution: z.string(),
  sources: z.array(
    z.strictObject({
      name: z.string(),
      url: z.string(),
      licence: z.string(),
      used_for: z.string(),
      checked_at: z.string(),
    }),
  ),
  holiday_years: z.array(z.int()),
  calendar_years: z.strictObject({ first: z.int(), last: z.int() }).describe('Years with static calendar files'),
  files: z.array(z.strictObject({ path: z.string(), summary: z.string() })),
});
const Text = z.strictObject({ text: z.string() });

export const routes: Route[] = [
  route({
    path: '/v1/index',
    id: 'getIndex',
    summary: 'What there is, with the data version and the licence',
    data: Index,
    every: once,
    answer: () => ({
      data_version: d.DATA_VERSION,
      license: d.DATA_LICENSE,
      attribution: d.attribution(),
      sources: s.sources,
      holiday_years: d.holidayYears(),
      calendar_years: CALENDAR_YEARS,
      files: routes.filter((r) => r.every).map((r) => ({ path: `${r.path}.json`, summary: r.summary })),
    }),
  }),
  route({
    path: '/v1/meta',
    id: 'getMeta',
    summary: 'Data version, licence, attribution, and facts about the country and the currency',
    data: Meta,
    every: once,
    answer: () => ({
      data_version: d.DATA_VERSION,
      data_license: d.DATA_LICENSE,
      attribution: d.attribution(),
      country: d.toPlain(d.country()),
      currency: d.toPlain(d.currency()),
    }),
  }),
  ...LEVELS.filter(([, level]) => level !== 'union').map(([path, level, , many]) =>
    route({
      path: `/v1/${path}`,
      id: operation('list', many),
      summary: `All current ${many}`,
      data: z.array(s.Place),
      every: once,
      answer: () => plainAll(d.listPlaces(level)),
    }),
  ),
  ...LEVELS.map(([path, level, one]) =>
    route({
      path: `/v1/${path}/{id}`,
      id: operation('get', one),
      summary: `One ${one}, with the places above it and the ids of those below`,
      takes: { params: idParam },
      data: s.PlaceDetail,
      every: idsOf(level),
      answer: ({ params }) => s.placeDetail(ofLevel(params.id, level).id),
    }),
  ),
  ...BELOW.map(([path, level, below, belowLevel]) =>
    route({
      path: `/v1/${path}/{id}/${below}`,
      id: operation('list', below, 'of', level),
      summary: `The current ${below.replace('-', ' ')} of one ${level}`,
      takes: { params: idParam },
      data: z.array(s.Place),
      every: idsOf(level),
      answer: ({ params }) => plainAll(d.children(ofLevel(params.id, level).id).filter((p) => p.level === belowLevel)),
    }),
  ),
  route({
    path: '/v1/postcodes',
    id: 'listPostOffices',
    summary: 'All post offices with their postcodes',
    data: z.array(s.PostOffice),
    every: once,
    answer: () => plainAll(d.postOffices()),
  }),
  route({
    path: '/v1/postcodes/{code}',
    id: 'getPostcode',
    summary: 'The post offices of one postcode',
    takes: { params: z.strictObject({ code: s.inputs.code.describe('Four digits, such as 1207') }) },
    data: s.Postcode,
    every: () => [...new Set(d.postOffices().map((o) => o.postcode))].map((code) => ({ code })),
    answer: ({ params }) => d.toPlain(d.lookupPostcode(params.code)),
  }),
  route({
    path: '/v1/holidays/{year}',
    id: 'listHolidays',
    summary: 'Holidays of a year. The static files have no filters and leave out cancelled holidays',
    takes: {
      params: z.strictObject({ year: s.inputs.year }),
      query: z.strictObject({
        category: s.HolidayCategory.optional(),
        region_id: s.inputs.code.optional().describe('A district, or a place in one. Leaves out other districts'),
        include_cancelled: z.boolean().optional(),
      }),
    },
    data: z.array(s.Holiday),
    every: () => d.holidayYears().map((year) => ({ year: String(year) })),
    answer: ({ params, query }) =>
      plainAll(
        d.holidays(params.year, {
          category: query.category ?? null,
          regionId: s.placeId(query.region_id),
          includeCancelled: query.include_cancelled ?? false,
        }),
      ),
  }),
  route({
    path: '/v1/calendar/{year}/{month}',
    id: 'getCalendarMonth',
    summary: 'The Bangla date of each day of a Gregorian month. The month has two digits',
    takes: { params: z.strictObject({ year: s.inputs.year, month: z.string().regex(/^(0[1-9]|1[0-2])$/) }) },
    data: z.array(s.BothDates),
    every: calendarYears,
    answer: ({ params }) => {
      const month = `${String(params.year).padStart(4, '0')}-${params.month}`;
      // Day 0 of the next month is the last day of this one. setUTCFullYear, because Date.UTC reads 99 as 1999.
      const last = new Date(0);
      last.setUTCFullYear(params.year, Number(params.month), 0);
      return Array.from({ length: last.getUTCDate() }, (_, i) =>
        s.bothDates(`${month}-${String(i + 1).padStart(2, '0')}`),
      );
    },
  }),
  route({
    path: '/v1/telecom/mobile-prefixes',
    id: 'listMobilePrefixes',
    summary: 'Mobile prefixes and the operator each was given to',
    data: z.array(s.MobilePrefix),
    every: once,
    answer: () => plainAll(d.mobilePrefixes()),
  }),
  route({
    path: '/v1/telecom/area-codes',
    id: 'listAreaCodes',
    summary: 'Landline area codes and IP telephony codes',
    data: z.array(s.AreaCode),
    every: once,
    answer: () => plainAll(d.areaCodes()),
  }),
  route({
    path: '/v1/banks',
    id: 'listBanks',
    summary: 'Scheduled banks',
    data: z.array(s.Bank),
    every: once,
    answer: () => plainAll(d.banks()),
  }),
  route({
    path: '/v1/population',
    id: 'listPopulation',
    summary: 'People in each division, district, upazila and city corporation, as counted in the 2022 census',
    data: z.array(s.Population),
    every: once,
    answer: () => plainAll(COUNTED.flatMap((level) => d.listPlaces(level)).flatMap((p) => d.population(p.id) ?? [])),
  }),
  route({
    path: '/v1/population/{id}',
    id: 'getPopulation',
    summary: 'People in one place. Null for a place that is newer than the census. There are no figures for unions',
    takes: { params: idParam },
    data: s.Population.nullable(),
    every: () => COUNTED.flatMap((level) => d.listPlaces(level)).map((p) => ({ id: p.id })),
    answer: ({ params }) => d.toPlain(d.population(params.id)),
  }),
  route({
    path: '/v1/universities',
    id: 'listUniversities',
    summary: 'Universities on the lists of the University Grants Commission. The static file has no filters',
    takes: { query: z.strictObject({ type: s.UniversityType.optional(), district_id: ofDistrict }) },
    data: z.array(s.University),
    every: once,
    answer: ({ query }) =>
      plainAll(d.universities({ type: query.type ?? null, districtId: query.district_id ?? null })),
  }),
  route({
    path: '/v1/railway-stations',
    id: 'listRailwayStations',
    summary: 'Railway and metro stations in use. The static file has no filters',
    takes: { query: z.strictObject({ district_id: ofDistrict }) },
    data: z.array(s.RailwayStation),
    every: once,
    answer: ({ query }) => plainAll(d.railwayStations({ districtId: query.district_id ?? null })),
  }),
  route({
    path: '/v1/airports',
    id: 'listAirports',
    summary: 'Airports, also those that no airline uses',
    data: z.array(s.Airport),
    every: once,
    answer: () => plainAll(d.airports()),
  }),
  route({
    path: '/v1/search-index/{lang}',
    id: 'getSearchIndex',
    summary: 'Names of all current places as a small table, to search in the browser',
    takes: { params: z.strictObject({ lang: s.Lang }) },
    data: z.strictObject({
      columns: z.array(z.string()),
      rows: z.array(z.tuple([z.string(), s.Level, z.string(), z.array(z.string()), z.string().nullable()])),
    }),
    every: () => [{ lang: 'en' }, { lang: 'bn' }],
    answer: ({ params: { lang } }) => ({
      columns: ['id', 'level', 'name', 'other_names', 'parent_id'],
      rows: LEVELS.flatMap(([, level]) => d.listPlaces(level)).map((p) => [
        p.id,
        p.level,
        lang === 'en' ? p.nameEn : p.nameBn,
        p.aliases.filter((a) => a.lang === lang).map((a) => a.name),
        p.parentId,
      ]),
    }),
  }),
  route({
    path: '/v1/search',
    id: 'searchPlaces',
    summary: 'Find places by name. Former names, other spellings and small mistakes are found too',
    takes: {
      query: z.strictObject({
        q: s.inputs.query,
        level: s.Level.optional(),
        within: s.inputs.code.optional().describe('Only places inside the place with this id'),
        limit: s.inputs.limit.default(10),
      }),
    },
    data: z.array(s.PlaceMatch),
    answer: ({ query: { q, level = null, within = null, limit } }) =>
      s.searchPlaces(q, { level, withinId: within, limit }),
  }),
  route({
    path: '/v1/nearest',
    id: 'locatePoint',
    summary: 'The place a point is in, and the place with the nearest centre',
    takes: { query: z.strictObject({ lat: s.inputs.lat, lon: s.inputs.lon, level: s.Level.optional() }) },
    data: s.Location,
    answer: ({ query: { lat, lon, level = null } }) => s.locate(lat, lon, level),
  }),
  route({
    path: '/v1/convert/date',
    id: 'convertDate',
    summary: 'A date in both calendars. Give either gregorian or bangla',
    takes: {
      query: z
        .strictObject({
          gregorian: s.inputs.date.optional(),
          bangla: z
            .string()
            .max(40)
            .optional()
            .describe('Bangla YEAR-MONTH-DAY, such as 1433-9-1. Bangla digits are fine'),
        })
        .refine((q) => (q.gregorian === undefined) !== (q.bangla === undefined), 'give either gregorian or bangla'),
    },
    data: s.BothDates,
    answer: ({ query }) => {
      if (query.gregorian !== undefined) return s.bothDates(query.gregorian);
      const m = /^([0-9]{1,4})-([0-9]{1,2})-([0-9]{1,2})$/.exec(d.toLatinDigits(query.bangla ?? ''));
      if (!m) throw new d.DeshkitError('invalid_date', 'a Bangla date is written YEAR-MONTH-DAY, such as 1433-9-1');
      return s.bothDates(d.fromBanglaDate(Number(m[1]), Number(m[2]), Number(m[3])));
    },
  }),
  route({
    path: '/v1/format/money',
    id: 'formatMoney',
    summary: 'An amount of taka as text, with lakh and crore commas or in words',
    takes: {
      query: z.strictObject({
        amount: s.inputs.amount,
        style: z.enum(['symbol', 'tk', 'code', 'words']).default('symbol').describe('৳1,50,000.00, Tk, BDT, or words'),
        lang: s.Lang.default('en').describe('Language of the words, or of the digits'),
      }),
    },
    data: Text,
    answer: ({ query: { amount, style, lang } }) => ({
      text:
        style === 'words'
          ? d.amountToWords(amount, { lang })
          : d.formatMoney(amount, { style, digits: lang === 'bn' ? 'bangla' : 'latin' }),
    }),
  }),
  route({
    path: '/v1/words',
    id: 'numberToWords',
    summary: 'A whole number in words',
    takes: {
      query: z.strictObject({
        n: s.inputs.amount.describe('A whole number'),
        lang: s.Lang.default('en'),
        system: s.NumberSystem.default('south_asian').describe('Lakh and crore, or million and billion'),
      }),
    },
    data: Text,
    answer: ({ query: { n, lang, system } }) => ({ text: d.numberToWords(n, { lang, system }) }),
  }),
  route({
    method: 'post',
    path: '/v1/validate',
    id: 'validateIdentifiers',
    summary:
      'Check the form of up to 1,000 phone numbers, NIDs, birth registration numbers, e-TINs, BINs and postcodes. ' +
      'It cannot tell whether a number exists or whose it is. Values are not logged or stored',
    takes: {
      body: z.array(z.strictObject({ kind: s.IdentifierKind, value: s.inputs.value })).max(1000),
    },
    data: z.array(s.Identified).describe('One result for each item, in the same order'),
    answer: ({ body }) => body.map(({ kind, value }) => s.identify(kind, value)),
  }),
];
