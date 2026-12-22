import { expect, it } from 'vitest';
import { answerHas } from '../../../tools/answer-has.ts';
import manifest from '../package.json' with { type: 'json' };
import registry from '../server.json' with { type: 'json' };

it('has the same name and version in the registry file as in the package', () => {
  const { name, mcpName, version } = manifest as Record<string, string>;
  const entry = registry as { name: string; version: string; description: string; packages: object[] };
  expect(entry).toMatchObject({ name: mcpName, version, packages: [{ identifier: name, version }] });
  expect(entry.description.length).toBeLessThanOrEqual(100);
});

it.each([
  ['Now it is open', [['no', 'closed']], false],
  ['No, it is closed.', [['no', 'open']], true],
  ['8 Falgun, 1358', ['8 falgun 1358'], true],
  ['18 Falgun 1358', ['8 Falgun 1358'], false],
  ['It is Cox’s Bazar', ["Cox's", 'Bazar'], true],
  ['২৫ বৈশাখী', ['২৫ বৈশাখ'], false],
])('scores the answer %j against %j', (answer, wanted, right) => {
  expect(answerHas(answer, wanted)).toBe(right);
});
