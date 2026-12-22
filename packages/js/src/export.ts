import { writeFileSync } from 'node:fs';
import * as d from './index.ts';

type Row = Record<string, unknown>;

const places = (level: d.Level) => () => d.listPlaces(level);

const TABLES: Record<string, () => object[]> = {
  divisions: places('division'),
  districts: places('district'),
  upazilas: places('upazila'),
  city_corporations: places('city_corporation'),
  unions: places('union'),
  post_offices: () => d.postOffices(),
  holidays: () => d.holidayYears().flatMap((y) => d.holidays(y, { includeCancelled: true })),
  banks: () => d.banks(),
  mobile_prefixes: () => d.mobilePrefixes(),
  area_codes: () => d.areaCodes(),
};

export const exportTables = (): string[] => Object.keys(TABLES);
export const isTable = (name: string): boolean => Object.hasOwn(TABLES, name);

const snake = (s: string): string => s.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);

/** The same value with snake_case keys, as in the release files. */
export function toSnake(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(toSnake);
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [snake(k), toSnake(v)]));
}

const rowsOf = (table: string): Row[] => (TABLES[table] as () => object[])().map((r) => toSnake(r) as Row);

/** One cell of a table. Lists are joined with `;`, and of an alias only the name is kept. */
function cell(value: unknown): unknown {
  if (!Array.isArray(value)) return value;
  return value.map((v) => (typeof v === 'object' ? (v as { name: string }).name : v)).join(';');
}

function csvCell(value: unknown): string {
  const text = value === null ? '' : String(cell(value));
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function exportText(table: string, format: 'csv' | 'json'): string {
  const rows = rowsOf(table);
  if (format === 'json') return `${JSON.stringify(rows, null, 2)}\n`;
  const lines = [Object.keys(rows[0] as Row), ...rows.map((r) => Object.values(r))];
  return lines.map((line) => `${line.map(csvCell).join(',')}\n`).join('');
}

/** Make a new SQLite file with one table for each name. */
export function writeSqlite(file: string, tables: string[]): void {
  const sqlite = process.getBuiltinModule('node:sqlite');
  if (!sqlite) throw new Error('sqlite needs Node.js 22.13 or newer');
  writeFileSync(file, '', { flag: 'wx' });
  const db = new sqlite.DatabaseSync(file);
  try {
    db.exec('BEGIN');
    for (const table of tables) {
      const rows = rowsOf(table);
      const columns = Object.keys(rows[0] as Row);
      db.exec(`CREATE TABLE ${table} (${columns.join(', ')})`);
      const insert = db.prepare(`INSERT INTO ${table} VALUES (${columns.map(() => '?').join(', ')})`);
      for (const row of rows) {
        const values = Object.values(row).map((v) => (typeof v === 'boolean' ? Number(v) : cell(v)));
        insert.run(...(values as (string | number | null)[]));
      }
    }
    db.exec('COMMIT');
  } finally {
    db.close();
  }
}
