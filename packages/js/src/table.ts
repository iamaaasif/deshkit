/** Rows stored as arrays, with the column names once. */
export interface Table {
  columns: string[];
  rows: unknown[][];
}

const camel = (s: string): string => s.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase());

/** The same object with camelCase keys. Lists inside are copied. */
export function camelKeys<T>(value: object): T {
  const entries = Object.entries(value).map(([k, v]) => [camel(k), Array.isArray(v) ? [...v] : v]);
  return Object.fromEntries(entries) as T;
}

/** The contents of a data file. In the built package a file is a function that parses its text; see tsdown.config.ts. */
export const open = (file: unknown): unknown => (typeof file === 'function' ? file() : file);

/** Turn a stored table into frozen objects with camelCase keys. */
export function readTable<T>(table: unknown): T[] {
  const { columns, rows } = open(table) as Table;
  const keys = columns.map(camel);
  return rows.map((row) => Object.freeze(Object.fromEntries(keys.map((key, i) => [key, row[i]]))) as T);
}

/** Run `make` on first use and keep the result. */
export function lazy<T>(make: () => T): () => T {
  let value: { is: T } | undefined;
  return () => {
    value ??= { is: make() };
    return value.is;
  };
}
