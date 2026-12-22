import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as deshkit from '../src/index.ts';

interface Case {
  id: string;
  fn: string;
  args: Record<string, unknown>;
  expect?: unknown;
  error?: string;
}

const dir = new URL('../../../conformance/vectors/', import.meta.url);
const camel = (s: string): string => s.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase());

/** Which arguments are positional, in order. Everything else goes in the options object. */
const POSITIONAL: Record<string, string[]> = {
  to_bangla_date: ['date'],
  from_bangla_date: ['year', 'month', 'day'],
};

function call(c: Case): unknown {
  const fn = (deshkit as Record<string, unknown>)[camel(c.fn)];
  const names = POSITIONAL[c.fn];
  if (typeof fn !== 'function' || !names) throw new Error(`no such function ${c.fn}`);
  const rest = Object.entries(c.args).filter(([k]) => !names.includes(k));
  const args = names.map((n) => c.args[n]);
  if (rest.length) args.push(Object.fromEntries(rest.map(([k, v]) => [camel(k), v])));
  return fn(...args);
}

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

it('finds the vectors', () => expect(files.length).toBeGreaterThan(0));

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
