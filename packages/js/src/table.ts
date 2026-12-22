/** Rows stored as arrays, with the column names once. */
export interface Table {
  columns: string[];
  rows: unknown[][];
}

const camel = (s: string): string => s.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase());

/** Turn a stored table into frozen objects with camelCase keys. */
export function readTable<T>(table: unknown): T[] {
  const { columns, rows } = table as Table;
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
