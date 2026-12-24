// The Python package has the same commands and prints the same text. conformance/cli.json checks both.
import { writeFileSync } from 'node:fs';
import manifest from '../package.json' with { type: 'json' };
import { exportTables, exportText, isTable, writeSqlite } from './export.ts';
import * as d from './index.ts';
import { oneOf } from './options.ts';

export const HELP = `Bangladesh reference data and helpers.

Usage: deshkit COMMAND [ARGUMENTS] [OPTIONS]

  lookup CODE          a place, by Deshkit id, BBS code or ISO code
  search NAME          places by name       --level LEVEL --within ID --limit N
  children ID          places inside one    --level LEVEL
  postcode CODE|NAME   post offices         --limit N
  date DATE            to a Bangla date, or from one with --bangla (YEAR-MONTH-DAY)
  holidays YEAR        holidays             --category CATEGORY --region ID
  money AMOUNT         taka                 --style symbol|tk|code|words --lang en|bn
  words NUMBER         a number in words    --lang en|bn --system south_asian|international
  phone NUMBER         check a phone number
  validate KIND VALUE  check the form of a nid, birth_registration, etin, bin or postcode
  export TABLE         a whole table        --format csv|json|sqlite --out FILE
                       divisions, districts, upazilas, city_corporations, unions (current ones),
                       post_offices, holidays, banks, mobile_prefixes, area_codes, population,
                       universities, railway_stations, airports, or all with sqlite

Every command takes --json. Put -- before a value that starts with two dashes.
Exit status: 0 done, 1 not found or not valid, 2 wrong usage.
`;

const VALUES = ['level', 'within', 'limit', 'category', 'region', 'style', 'lang', 'system', 'format', 'out'];
const FLAGS = ['json', 'bangla', 'help', 'version'];
const COMMANDS: Record<string, { args: number; options: string[] }> = {
  lookup: { args: 1, options: [] },
  search: { args: 1, options: ['level', 'within', 'limit'] },
  children: { args: 1, options: ['level'] },
  postcode: { args: 1, options: ['limit'] },
  date: { args: 1, options: ['bangla'] },
  holidays: { args: 1, options: ['category', 'region'] },
  money: { args: 1, options: ['style', 'lang'] },
  words: { args: 1, options: ['lang', 'system'] },
  phone: { args: 1, options: [] },
  validate: { args: 2, options: [] },
  export: { args: 1, options: ['format', 'out'] },
};
const VALIDATORS: Record<string, (value: string) => d.ValidationResult> = {
  nid: d.validateNid,
  birth_registration: d.validateBirthRegistration,
  etin: d.validateEtin,
  bin: d.validateBin,
  postcode: d.validatePostcode,
};

class UsageError extends Error {}

/** What a command prints: lines for people, a value for `--json`, and whether the answer is a yes. */
interface Output {
  lines: string[];
  value: unknown;
  ok?: boolean;
}

interface Input {
  words: string[];
  options: Record<string, string>;
}

function parse(argv: string[]): Input {
  const words: string[] = [];
  const options: Record<string, string> = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i] as string;
    if (arg === '--') {
      words.push(...argv.slice(i + 1));
      break;
    }
    if (!arg.startsWith('--')) {
      words.push(arg);
      continue;
    }
    const at = arg.indexOf('=');
    const name = at < 0 ? arg.slice(2) : arg.slice(2, at);
    if (FLAGS.includes(name) && at < 0) options[name] = 'yes';
    else if (VALUES.includes(name)) {
      const value = at < 0 ? argv[++i] : arg.slice(at + 1);
      if (value === undefined) throw new UsageError(`--${name} needs a value`);
      options[name] = value;
    } else throw new UsageError(`unknown option ${arg}`);
  }
  return { words, options };
}

function whole(name: string, value: string | undefined, otherwise: number): number {
  if (value === undefined) return otherwise;
  if (!/^[0-9]{1,9}$/.test(value)) throw new UsageError(`${name} must be a whole number`);
  return Number(value);
}

const names = (p: { nameEn: string; nameBn: string }): string => `${p.nameEn} · ${p.nameBn}`;

function row(place: d.Place, parents: readonly d.Place[]): string {
  const inside = parents.length ? `  (${parents.map((p) => p.nameEn).join(', ')})` : '';
  return `${place.id.padEnd(12)} ${place.level.padEnd(16)} ${names(place)}${inside}`;
}

function facts(pairs: [string, string | number | null][]): string[] {
  return pairs.flatMap(([name, value]) => (value === null || value === '' ? [] : [`${name.padEnd(10)} ${value}`]));
}

function lookup(code: string): Output {
  const place = d.getPlace(code);
  const inside = d.parents(place.id).map((p) => `${p.nameEn} (${p.id})`);
  const lines = facts([
    ['id', place.id],
    ['level', place.level],
    ['in', inside.join(', ')],
    ['BBS code', place.bbsCode],
    ['ISO code', place.isoCode],
    ['also', place.aliases.map((a) => `${a.name} (${a.kind})`).join(', ')],
    ['centre', place.lat === null ? null : `${place.lat}, ${place.lon}`],
    ['area', place.areaSqkm === null ? null : `${place.areaSqkm} sq km`],
    ['website', place.website],
    ['since', place.validFrom],
    ['until', place.validTo],
    ['now part of', place.replacedBy],
  ]);
  return { lines: [names(place), ...lines], value: place };
}

function postcode(text: string, limit: number): Output {
  const line = (o: d.PostOffice): string => {
    const area = d.getPlace(o.upazilaId ?? o.cityCorporationId ?? o.districtId);
    const inside = [area, ...d.parents(area.id)].filter((p) => p.level !== 'division').map((p) => p.nameEn);
    return `${o.postcode}  ${o.nameEn}, ${o.thana}  (${inside.join(', ')})`;
  };
  if (/^[0-9]{4}$/.test(d.toLatinDigits(text))) {
    const value = d.lookupPostcode(text);
    return { lines: value.postOffices.map(line), value };
  }
  const value = d.searchPostOffices(text, { limit });
  return { lines: value.map((m) => line(m.postOffice)), value, ok: value.length > 0 };
}

function date(text: string, isBangla: boolean): Output {
  let gregorian = text;
  if (isBangla) {
    const m = /^([0-9]{1,4})-([0-9]{1,2})-([0-9]{1,2})$/.exec(d.toLatinDigits(text));
    if (!m) throw new UsageError('a Bangla date is written YEAR-MONTH-DAY, such as 1433-9-1');
    gregorian = d.fromBanglaDate(Number(m[1]), Number(m[2]), Number(m[3]));
  }
  const bangla = d.toBanglaDate(gregorian);
  const value = {
    gregorian,
    bangla,
    textBn: d.formatBanglaDate(gregorian, { weekday: true }),
    textEn: d.formatBanglaDate(gregorian, { weekday: true, lang: 'en' }),
    season: d.season(bangla.month),
  };
  const lines = facts([
    ['Gregorian', gregorian],
    ['Bangla', value.textBn],
    ['English', value.textEn],
    ['season', `${value.season.bn} · ${value.season.en} (${value.season.meaning})`],
    ['note', bangla.exact ? null : 'before 1394 BS a printed date can differ by a day or two'],
  ]);
  return { lines, value };
}

function holidays(year: number, options: Record<string, string>): Output {
  const category = (options.category ?? null) as d.HolidayCategory | null;
  const value = d.holidays(year, { category, regionId: options.region ?? null });
  const lines = value.map((h) => {
    const notes = [
      h.community,
      h.regions.length ? `only ${h.regions.map((r) => d.getPlace(r).nameEn).join(', ')}` : null,
      h.lunar && h.status === 'scheduled' ? 'may move with the moon' : null,
      h.status === 'changed' ? `moved from ${h.scheduledDate}` : null,
      h.verified ? null : 'not verified',
    ].filter((n) => n !== null);
    return `${h.date}  ${h.category.padEnd(15)}  ${names(h)}${notes.length ? `  (${notes.join('; ')})` : ''}`;
  });
  return { lines, value };
}

function money(amount: string, options: Record<string, string>): Output {
  const lang = (options.lang ?? 'en') as d.Lang;
  const style = oneOf('style', options.style ?? 'symbol', ['symbol', 'tk', 'code', 'words']);
  const digits = lang === 'bn' ? 'bangla' : 'latin';
  const text =
    style === 'words'
      ? d.amountToWords(amount, { lang })
      : d.formatMoney(amount, { style: style as d.MoneyStyle, digits });
  return { lines: [text], value: { text } };
}

function phone(number: string): Output {
  const value = d.parsePhone(number);
  if (!value.valid) return { lines: [`not valid: ${value.reason}`], value, ok: false };
  const lines = facts([
    ['national', d.formatPhone(number)],
    ['world', d.formatPhone(number, { style: 'international' })],
    ['type', value.type],
    ['area', value.area?.name ?? null],
    ['operator', value.type === 'mobile' ? `${value.originalOperator} (may have changed)` : null],
  ]);
  return { lines, value };
}

function validate(kind: string, text: string): Output {
  const check = Object.hasOwn(VALIDATORS, kind) ? VALIDATORS[kind] : undefined;
  if (!check) throw new UsageError(`KIND must be ${Object.keys(VALIDATORS).join(', ')}`);
  const value = check(text);
  const line = value.valid ? `valid form: ${value.normalized}` : `not valid: ${value.reason}`;
  return {
    lines: [line, ...(value.notes.includes('format_only') ? ['Only the form was checked.'] : [])],
    value,
    ok: value.valid,
  };
}

function answer(command: string, words: string[], options: Record<string, string>): Output {
  const [first = '', second = ''] = words;
  const level = (options.level ?? null) as d.Level | null;
  switch (command) {
    case 'lookup':
      return lookup(first);
    case 'search': {
      const limit = whole('--limit', options.limit, 10);
      const value = d.searchPlaces(first, { level, withinId: options.within ?? null, limit });
      return { lines: value.map((m) => row(m.place, m.parents)), value, ok: value.length > 0 };
    }
    case 'children': {
      const value = d.children(first, { level });
      return { lines: value.map((p) => row(p, [])), value };
    }
    case 'postcode':
      return postcode(first, whole('--limit', options.limit, 10));
    case 'date':
      return date(first, 'bangla' in options);
    case 'holidays':
      return holidays(whole('YEAR', first, 0), options);
    case 'money':
      return money(first, options);
    case 'words': {
      const system = (options.system ?? 'south_asian') as d.NumberSystem;
      const text = d.numberToWords(first, { lang: (options.lang ?? 'en') as d.Lang, system });
      return { lines: [text], value: { text } };
    }
    case 'phone':
      return phone(first);
    default:
      return validate(first, second);
  }
}

function exportTable(name: string, options: Record<string, string>): string {
  const format = options.format ?? ('json' in options ? 'json' : 'csv');
  if (!['csv', 'json', 'sqlite'].includes(format)) throw new UsageError('--format must be csv, json or sqlite');
  if (!isTable(name) && !(name === 'all' && format === 'sqlite')) throw new UsageError(`there is no table ${name}`);
  const { out } = options;
  if (format === 'sqlite') {
    if (!out) throw new UsageError('--format sqlite needs --out FILE');
    writeSqlite(out, name === 'all' ? exportTables() : [name]);
    return '';
  }
  const text = exportText(name, format as 'csv' | 'json');
  if (!out) return text;
  writeFileSync(out, text, { flag: 'wx' });
  return '';
}

/** Run one command. Returns the exit status. */
export function main(argv: string[], print: (s: string) => void, warn: (s: string) => void): number {
  try {
    const { words, options } = parse(argv.map((a) => (a === '-h' ? '--help' : a)));
    const [command, ...rest] = words;
    if ('version' in options) {
      print(`deshkit ${(manifest as { version: string }).version} (data ${d.DATA_VERSION})\n`);
      return 0;
    }
    if ('help' in options || command === undefined) {
      print(HELP);
      return 'help' in options ? 0 : 2;
    }
    const known = Object.hasOwn(COMMANDS, command) ? COMMANDS[command] : undefined;
    if (!known) throw new UsageError(`unknown command ${command}`);
    if (rest.length !== known.args)
      throw new UsageError(`${command} takes ${known.args} argument${known.args > 1 ? 's' : ''}`);
    for (const name of Object.keys(options)) {
      if (name !== 'json' && !known.options.includes(name)) throw new UsageError(`${command} does not take --${name}`);
    }
    if (command === 'export') {
      print(exportTable(rest[0] as string, options));
      return 0;
    }
    const { lines, value, ok = true } = answer(command, rest, options);
    print('json' in options ? `${JSON.stringify(d.toPlain(value), null, 2)}\n` : lines.map((l) => `${l}\n`).join(''));
    if (!ok && !lines.length && !('json' in options)) warn('nothing found\n');
    return ok ? 0 : 1;
  } catch (error) {
    if (error instanceof UsageError) {
      warn(`deshkit: ${error.message}\nTry deshkit --help\n`);
      return 2;
    }
    if (error instanceof d.DeshkitError) {
      warn(`deshkit: ${error.message}\n`);
      return 1;
    }
    const { code, message } = error as NodeJS.ErrnoException;
    if (code === undefined) throw error;
    // From writing a file: it exists already, or its folder does not.
    warn(`deshkit: ${message}\n`);
    return 1;
  }
}
