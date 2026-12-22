import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterAll, describe, expect, it } from 'vitest';
import { main } from '../src/cli.ts';

const shared = JSON.parse(readFileSync(new URL('../../../conformance/cli.json', import.meta.url), 'utf8')) as {
  args: string[];
  status: number;
  stdout: string;
}[];

function run(...args: string[]): { status: number; stdout: string; stderr: string } {
  let stdout = '';
  let stderr = '';
  const status = main(
    args,
    (s) => (stdout += s),
    (s) => (stderr += s),
  );
  return { status, stdout, stderr };
}

describe('the shared commands', () => {
  it.each(shared.map((c) => [c.args.join(' ') || '(nothing)', c] as const))('%s', (_, c) => {
    const { status, stdout, stderr } = run(...c.args);
    expect({ status, stdout }).toEqual({ status: c.status, stdout: c.stdout });
    if (status !== 0 && !stdout) expect(stderr).not.toBe('');
  });
});

describe('files', () => {
  const dir = mkdtempSync(join(tmpdir(), 'deshkit-'));
  afterAll(() => rmSync(dir, { recursive: true }));

  it('writes a new file and leaves an old one alone', () => {
    const file = join(dir, 'banks.csv');
    expect(run('export', 'banks', '--out', file)).toEqual({ status: 0, stdout: '', stderr: '' });
    expect(readFileSync(file, 'utf8')).toBe(run('export', 'banks').stdout);
    expect(run('export', 'mobile_prefixes', '--out', file).status).toBe(1);
    expect(readFileSync(file, 'utf8')).toBe(run('export', 'banks').stdout);
    expect(run('export', 'banks', '--out', join(dir, 'no', 'such', 'folder')).status).toBe(1);
  });

  it('writes SQLite with every table', () => {
    const file = join(dir, 'all.sqlite');
    expect(run('export', 'all', '--format', 'sqlite', '--out', file).status).toBe(0);
    const db = new DatabaseSync(file);
    expect(db.prepare('SELECT count(*) AS n FROM upazilas').get()).toEqual({ n: 497 });
    expect(db.prepare("SELECT name_bn, aliases FROM districts WHERE id = 'ds-2019'").get()).toEqual({
      name_bn: 'কুমিল্লা',
      aliases: 'Comilla',
    });
    db.close();
    expect(existsSync(file)).toBe(true);
  });
});

it('prints its version', () => {
  expect(run('--version').stdout).toMatch(/^deshkit \d+\.\d+\.\d+ \(data \d{4}\.\d+\.\d+\)\n$/);
});
