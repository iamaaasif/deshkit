import * as built from '../../packages/js/dist/index.mjs';
import { type Case, call, matches } from '../../packages/js/test/call.ts';

/** Run every shared test case with the built package, in whatever runs this file. Returns one line for the result. */
export function runCases(cases: Case[]): string {
  const wrong = cases.filter((c) => {
    try {
      const actual = call(c, built);
      return c.error !== undefined || !matches(c.expect, actual);
    } catch (error) {
      return c.error === undefined || (error as { kind?: string }).kind !== c.error;
    }
  });
  const some = wrong.slice(0, 5).map((c) => c.id);
  return `${cases.length} cases, ${wrong.length} wrong${wrong.length ? `: ${some.join(', ')}` : ''}`;
}
