/**
 * Write the reference pages of the documentation from the code: functions, datasets and API addresses, and the pages
 * that are a package's README. `node tools/docs-reference.ts --check` only says which pages are out of date.
 * Needs: pnpm build, deshkit-pipeline build.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { routes } from '../api/server/src/routes.ts';
import { REPOSITORY } from '../docs/site/repository.ts';
import * as deshkit from '../packages/js/src/index.ts';

const root = new URL('..', import.meta.url).pathname;
const read = (path: string): string => readFileSync(join(root, path), 'utf8');
const pages: Record<string, string> = {};
const page = (path: string, title: string, description: string, body: string): void => {
  pages[`docs/site/src/content/docs/${path}`] =
    `---\ntitle: ${JSON.stringify(title)}\ndescription: ${JSON.stringify(description)}\neditUrl: false\n---\n\n` +
    `<!-- Written by tools/docs-reference.ts. Do not edit. -->\n\n${body.trim()}\n`;
};
const cell = (text: string): string => text.replaceAll('|', '\\|').replaceAll('\n', ' ').replaceAll('<', '&lt;');

// Functions

const GROUPS: Record<string, string[]> = {
  Places: ['getPlace', 'searchPlaces', 'listPlaces', 'children', 'parents', 'nearestPlace'],
  Post: ['lookupPostcode', 'searchPostOffices', 'postOffices'],
  'Bangla calendar': ['toBanglaDate', 'fromBanglaDate', 'formatBanglaDate', 'season'],
  'Holidays and working days': [
    'holidays',
    'holidayYears',
    'isHoliday',
    'isWorkingDay',
    'nextWorkingDay',
    'addWorkingDays',
  ],
  'Money and numbers': ['formatMoney', 'formatNumber', 'amountToWords', 'numberToWords', 'parseNumber'],
  'Phone numbers': ['parsePhone', 'formatPhone', 'mobilePrefixes', 'areaCodes'],
  'Forms of identifiers': [
    'validateNid',
    'validateBirthRegistration',
    'validateEtin',
    'validateBin',
    'validatePostcode',
  ],
  Text: ['toBanglaDigits', 'toLatinDigits', 'normalizeBangla', 'isBangla', 'searchKey'],
  'Population, universities and transport': ['population', 'universities', 'railwayStations', 'airports'],
  'Banks, country and licence': ['banks', 'country', 'currency', 'attribution'],
};
const HERE_ONLY = ['toPlain'];
const sources = [
  'banks',
  'census',
  'transport',
  'universities',
  'meta',
  'plain',
  'geo/full',
  'postal/index',
  'calendar/bangla',
  'calendar/names',
  'holidays/index',
]
  .concat(['numbers/index', 'numbers/words', 'phone/index', 'text/index', 'validate/index'])
  .map((f) => read(`packages/js/src/${f}.ts`))
  .join('\n');
const python = read('packages/python/src/deshkit/__init__.py');
const php = read('packages/php/src/Deshkit.php');

function describe(name: string): string {
  const found = new RegExp(`/\\*\\*((?:(?!\\*/)[\\s\\S])*)\\*/\\s*export function ${name}\\b`).exec(sources)?.[1];
  if (!found) throw new Error(`${name} has no description`);
  return found.replace(/\n\s*\* ?/g, ' ').trim();
}

const functions = Object.entries(deshkit).flatMap(([name, value]) =>
  typeof value === 'function' && !/^[A-Z]/.test(name) ? [name] : [],
);
const grouped = [...Object.values(GROUPS).flat(), ...HERE_ONLY];
const difference = [...functions.filter((f) => !grouped.includes(f)), ...grouped.filter((f) => !functions.includes(f))];
if (difference.length) throw new Error(`GROUPS in this file does not match the functions: ${difference}`);
let body =
  'The three languages have the same functions with the same results. Names follow the habits of each language: ' +
  '`searchPlaces` in JavaScript, `search_places` in Python, `Deshkit::searchPlaces` in PHP. Options are an object in ' +
  'JavaScript and named arguments in Python and PHP.\n';
for (const [group, names] of Object.entries(GROUPS)) {
  body += `\n## ${group}\n\n| JavaScript, PHP | Python | |\n| --- | --- | --- |\n`;
  for (const name of names) {
    const snake = name.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
    if (!python.includes(`"${snake}"`)) throw new Error(`Python has no ${snake}`);
    if (!php.includes(`function ${name}(`)) throw new Error(`PHP has no ${name}`);
    body += `| \`${name}\` | \`${snake}\` | ${cell(describe(name))} |\n`;
  }
}
body +=
  '\nThe types in your editor show every option. A mistake throws a `DeshkitError` (in PHP a `DeshkitException`) with a `kind`: ' +
  '`invalid_date`, `invalid_number`, `out_of_range`, `not_found`, `year_not_covered` or `invalid_argument`. The checks of phone ' +
  'numbers and identifiers do not throw; they return `valid` and a `reason`.\n';
page('reference/functions.md', 'Functions', 'Every function, with its name in each language', body);

// Datasets

const DATASETS: Record<string, string> = {
  divisions: 'Divisions.',
  districts: 'Districts.',
  upazilas: 'Upazilas. Areas inside city corporations are not upazilas.',
  city_corporations: 'City corporations.',
  unions: 'Unions, with those that a city corporation has taken over.',
  metro_thanas: 'Postal thanas inside city corporations.',
  post_offices: 'Post offices with their postcodes.',
  holidays: 'Holidays, one record for each day, with moved and cancelled ones.',
  working_days: 'Weekend days on which offices were told to open.',
  banks: "Scheduled banks on Bangladesh Bank's list.",
  mobile_prefixes: 'Mobile prefixes.',
  area_codes: 'Landline area codes, private operators and IP telephony codes.',
  population:
    'People counted in the 2022 census in each division, district, upazila and city corporation. In most districts the ' +
    'people of a city corporation are also in the figures of its upazilas, so do not add the two.',
  universities: 'Universities on the lists of the University Grants Commission.',
  railway_stations: 'Railway stations and stations of the Dhaka Metro Rail that are in use.',
  airports: 'Airports with an ICAO code.',
};
const FIELDS: Record<string, string> = {
  id: 'Never changes and is never used again for something else',
  bbs_code: 'Code of the Bangladesh Bureau of Statistics, for joining with census data',
  iso_code: 'ISO 3166-2 code, for divisions and districts',
  level: '`division`, `district`, `city_corporation`, `upazila` or `union`',
  name_en: 'English name',
  name_bn: 'Bangla name',
  aliases: 'Other names, each with `lang` and `kind`: `former`, `alternative`, `short` or `misspelling`',
  parent_id: 'The place above it',
  lat: 'Latitude of the centre point',
  lon: 'Longitude of the centre point',
  area_sqkm: 'Area in square kilometres',
  website: 'Official website',
  valid_from: 'The day it began, when known',
  valid_to: 'The day it ended, when known',
  replaced_by: 'What it became part of. A place is current when this and `valid_to` are empty',
  sources: 'Ids of the sources in `data/sources.yaml`',
  city_corporation_id: 'The city corporation it is in',
  district_id: 'The district it is in',
  upazila_id: 'The upazila it is in',
  postcodes: 'Its postcodes',
  postcode: 'Four digits',
  thana: 'Postal thana. This is a postal area and not always an upazila',
  link_method:
    'How the upazila was found: `thana_name`, `metro_thana`, `coordinates`, `district` (only the district is known) or `manual`',
  date: 'The day',
  key: 'Name for programs, the same every year',
  category: '`general`, `executive_order`, `optional`, `bank` or `special`',
  community: 'For optional holidays, whose holiday it is',
  regions: 'Districts, when it is only a holiday there',
  closes: 'What is closed: `government`, `bank`, both, or nothing for optional holidays',
  lunar: 'Whether the date depends on the moon',
  status:
    'For holidays `scheduled` (can still move), `confirmed`, `changed` or `cancelled`. Elsewhere whether it is in use',
  scheduled_date: 'The first date, when it was moved',
  verified: 'False when only news reports say so',
  documents: 'Ids of the notices in `data/calendar/documents.yaml`',
  opens: 'Which offices opened',
  short_name: 'Short name',
  type: 'Kind',
  note: 'What else to know',
  prefix: 'The first three digits of the number',
  operator: 'The operator that the prefix was given to',
  brand: 'Its brand',
  code: 'The code with its leading 0',
  name: 'The area or the operator',
  district_ids: 'The districts it covers, when known',
  place_id: 'The place that was counted',
  population: 'People counted, before the correction that the census made later for people who were missed',
  male: 'Known for divisions and districts only',
  female: 'Known for divisions and districts only',
  hijra: 'Known for divisions and districts only',
  census_year: 'The year of the census',
  established: 'The year it began, on the list of the commission',
  iata: 'IATA code, when it has one',
  icao: 'ICAO code',
  scheduled_service: 'Whether airlines fly there on a schedule',
};
body =
  'A data release has every dataset as JSON and CSV, all of them in one SQLite file, and the boundaries as GeoJSON and TopoJSON. ' +
  '`manifest.json` lists the files with their checksums, and `schema/` describes the JSON. The same field names are in the API ' +
  'and in Python. JavaScript and PHP write them as `nameEn`.\n';
for (const [name, summary] of Object.entries(DATASETS)) {
  const { records } = JSON.parse(read(`dist/json/${name}.json`)) as { records: Record<string, unknown>[] };
  const { items } = JSON.parse(read(`schema/${name}.schema.json`)) as { items: { properties: object } };
  body += `\n## ${name}\n\n${summary} ${records.length.toLocaleString('en')} records.\n\n| Field | |\n| --- | --- |\n`;
  for (const field of Object.keys(items.properties)) {
    const text = FIELDS[field];
    if (!text) throw new Error(`no description for the field ${name}.${field}`);
    body += `| \`${field}\` | ${cell(text)} |\n`;
  }
}
page('reference/data.md', 'Datasets', 'Every dataset and field', body);

// API

const names = (schema: { shape: object } | undefined): string =>
  Object.keys(schema?.shape ?? {})
    .map((k) => `\`${k}\``)
    .join(', ');
body =
  'Every answer is `{"data_version", "data"}`. Every error is a problem document with a `kind` and a `detail`. ' +
  '`/openapi.json` on the server has the exact shape of each answer. Addresses with a file can also be served by any web host: ' +
  'add `.json` to them.\n\n| Address | Options | File | |\n| --- | --- | --- | --- |\n';
for (const r of routes) {
  const method = r.method === 'get' ? '' : `${r.method.toUpperCase()} `;
  body += `| \`${method}${r.path}\` | ${names(r.query)} | ${r.every ? 'yes' : ''} | ${cell(r.summary)} |\n`;
}
page('reference/api.md', 'API addresses', 'Every address of the API', body);

// READMEs

for (const [folder, path, title, description] of [
  ['packages/mcp', 'guides/mcp.md', 'AI assistants (MCP)', 'Give an assistant the data through the MCP server'],
  ['packages/laravel', 'guides/laravel.md', 'Laravel', 'Validation rules, Blade directives and tables for Laravel'],
  ['packages/boundaries', 'guides/boundaries.md', 'Map boundaries', 'Draw maps, and find the upazila at a point'],
  ['api/server', 'guides/server.md', 'API server', 'Run the API, or write it as files'],
] as const) {
  const text = read(`${folder}/README.md`)
    .replace(/^# .*\n/, '')
    .replace(/\]\((?!https?:|#)([^)]+)\)/g, `](${REPOSITORY}/blob/main/${folder}/$1)`);
  page(path, title, description, text);
}

const check = process.argv.includes('--check');
let stale = 0;
for (const [path, text] of Object.entries(pages)) {
  const file = join(root, path);
  if (existsSync(file) && readFileSync(file, 'utf8') === text) continue;
  stale++;
  if (check) console.error(`${path} is out of date; run: node tools/docs-reference.ts`);
  else {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
  }
}
console.log(check ? `${stale} pages out of date` : `${stale} pages written`);
process.exitCode = check && stale ? 1 : 0;
