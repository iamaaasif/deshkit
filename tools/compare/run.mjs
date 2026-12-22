// Send the same random inputs to the JavaScript, Python and PHP libraries and compare the answers.
// node tools/compare/run.mjs [cases per function] [seed]
import { execFile } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { call } from '../../packages/js/test/call.ts';
import { makeCases } from './cases.mjs';

const run = promisify(execFile);
const root = new URL('../..', import.meta.url).pathname;
const [count = 400, seed = 1] = process.argv.slice(2).map(Number);
const cases = makeCases(count, seed);
// Inside the repo, because the PHP container sees only the repo.
const dir = mkdtempSync(join(root, '.compare-'));

const snake = (s) => s.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
/** One form for every language: snake_case keys in order. */
const plain = (v) => {
  if (Array.isArray(v)) return v.map(plain);
  if (v === null || typeof v !== 'object') return v;
  return Object.fromEntries(
    Object.entries(v)
      .map(([k, x]) => [snake(k), plain(x)])
      .sort(([a], [b]) => (a < b ? -1 : 1)),
  );
};

function javascript() {
  return cases.map((c) => {
    try {
      return { ok: call(c) };
    } catch (e) {
      if (!e.kind) throw new Error(`${JSON.stringify(c)}: ${e.stack}`);
      return { error: e.kind };
    }
  });
}

try {
  writeFileSync(join(dir, 'cases.json'), JSON.stringify(cases));
  const name = dir.slice(root.length);
  const options = { cwd: root, maxBuffer: 1e9 };
  const [js] = await Promise.all([
    javascript(),
    run('uv', ['run', '-q', '--project', 'packages/python', 'python', 'tools/compare/run.py', dir], options),
    run('tools/php.sh', ['.', 'php', '-d', 'memory_limit=1G', 'tools/compare/run.php', name], options),
  ]);
  const read = (language) => JSON.parse(readFileSync(join(dir, `${language}.json`), 'utf8'));
  const others = { python: read('python'), php: read('php') };
  const text = (v) => JSON.stringify(plain(JSON.parse(JSON.stringify(v))));
  let different = 0;
  let errors = 0;
  cases.forEach((c, i) => {
    const expected = text(js[i]);
    if (js[i].error) errors += 1;
    for (const [language, results] of Object.entries(others)) {
      const actual = text(results[i]);
      if (actual === expected) continue;
      different += 1;
      if (different <= 20) {
        console.log(`${c.fn} ${JSON.stringify(c.args)}\n  js      ${expected.slice(0, 300)}`);
        console.log(`  ${language.padEnd(8)}${actual.slice(0, 300)}`);
      }
    }
  });
  console.log(`${cases.length} inputs, ${errors} of them refused with the same error, ${different} differences`);
  process.exitCode = different ? 1 : 0;
} finally {
  rmSync(dir, { recursive: true });
}
