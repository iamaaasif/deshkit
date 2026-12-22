import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as deshkit from '../src/index.ts';
import { type Case, call, camel, FUNCTIONS } from './call.ts';

const dir = new URL('../../../conformance/vectors/', import.meta.url);
/** Vectors use snake_case keys; the library returns camelCase ones. */
function matches(expected: unknown, actual: unknown): boolean {
  if (Array.isArray(expected)) {
    return (
      Array.isArray(actual) && actual.length === expected.length && expected.every((e, i) => matches(e, actual[i]))
    );
  }
  if (expected !== null && typeof expected === 'object') {
    if (actual === null || typeof actual !== 'object') return false;
    return Object.entries(expected).every(([k, v]) => matches(v, (actual as Record<string, unknown>)[camel(k)]));
  }
  return Object.is(expected, actual);
}

const files = readdirSync(dir).filter((f) => f.endsWith('.json'));

it('tests every function', () => {
  const tested = new Set(
    files.flatMap((f) =>
      (JSON.parse(readFileSync(new URL(f, dir), 'utf8')) as { cases: Case[] }).cases.map((c) => c.fn),
    ),
  );
  expect(FUNCTIONS.filter((fn) => !tested.has(fn))).toEqual([]);
});

for (const file of files) {
  const { cases } = JSON.parse(readFileSync(new URL(file, dir), 'utf8')) as { cases: Case[] };
  describe(file, () => {
    it.each(cases.map((c) => [c.id, c] as const))('%s', (_, c) => {
      if (c.error !== undefined) {
        let kind: unknown = 'nothing thrown';
        try {
          call(c);
        } catch (e) {
          kind = e instanceof deshkit.DeshkitError ? e.kind : e;
        }
        expect(kind).toBe(c.error);
        return;
      }
      const actual = call(c);
      expect(matches(c.expect, actual), `expected ${JSON.stringify(c.expect)}, got ${JSON.stringify(actual)}`).toBe(
        true,
      );
    });
  });
}
