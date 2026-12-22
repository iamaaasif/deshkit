// Check the size and speed limits of the built packages: pnpm build && node tools/budgets.mjs
// Speed is processor time, not time on the clock, so other programs on the machine change it less.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { build } from 'rolldown';

const root = new URL('..', import.meta.url).pathname;
const dist = join(root, 'packages/js/dist');
const dir = mkdtempSync(join(tmpdir(), 'deshkit-budgets-'));
const results = [];
const check = (what, value, limit, unit) => results.push({ what, value: Math.round(value * 10) / 10, limit, unit });

/** Size of a program that has only this code, as a browser would download it. */
async function size(code) {
  const input = join(dir, 'entry.mjs');
  writeFileSync(input, code);
  const { output } = await build({
    input,
    write: false,
    platform: 'neutral',
    logLevel: 'warn',
    output: { minify: true },
  });
  return output.reduce((sum, chunk) => sum + gzipSync(chunk.code).length, 0) / 1000;
}
const all = (...names) => names.map((n, i) => `export * as m${i} from '${dist}/${n}.mjs';`).join('\n');
const one = (name, from = 'index') => `export { ${name} } from '${dist}/${from}.mjs';`;

/** The least of nine fresh processes, each printing one number. Other programs on the machine can only add time. */
function least(command, args) {
  const values = Array.from({ length: 9 }, () => Number(execFileSync(command, args, { encoding: 'utf8', cwd: root })));
  return Math.min(...values);
}
const importTime = (file) => `
const start = process.cpuUsage();
await import('${dist}/${file}.mjs');
const { user, system } = process.cpuUsage(start);
console.log((user + system) / 1000);`;
const search = (fn) => `
const d = await import('${dist}/index.mjs');
const names = ['district', 'upazila', 'union'].flatMap((l) => d.listPlaces(l)).filter((_, i) => i % 9 === 0)
  .flatMap((p) => [p.nameEn, p.nameBn, p.nameEn.slice(0, 3), p.nameEn.replace('a', 'o') + 'x']);
d.${fn}('Dhaka');
for (const n of names.slice(0, 300)) d.${fn}(n);
const times = names.map((n) => { const s = process.cpuUsage(); d.${fn}(n); const e = process.cpuUsage(s); return e.user + e.system; });
console.log(times.sort((a, b) => a - b)[Math.floor(times.length * 0.95)] / 1000);`;
const node = (code) => least('node', ['--input-type=module', '-e', code]);
const python = (code) => least('uv', ['run', '-q', '--project', 'packages/python', 'python', '-c', code]);

try {
  check(
    'core: all but unions and post offices',
    await size(all('calendar', 'geo', 'holidays', 'numbers', 'phone', 'text')),
    300,
    'kB',
  );
  check('geo/full, with unions', await size(all('geo-full')), 1500, 'kB');
  check('everything', await size(all('index')), 300, 'kB');
  check('only formatMoney', await size(one('formatMoney')), 6, 'kB');
  check('only toBanglaDate', await size(one('toBanglaDate')), 3, 'kB');
  check('only isHoliday', await size(one('isHoliday')), 15, 'kB');
  check('import deshkit/geo', node(importTime('geo')), 50, 'ms');
  check('import deshkit', node(importTime('index')), 50, 'ms');
  check('searchPlaces, 95 of 100 calls', node(search('searchPlaces')), 5, 'ms');
  check('searchPostOffices, 95 of 100 calls', node(search('searchPostOffices')), 5, 'ms');
  const start = 'import time; s = time.process_time(); import deshkit; print((time.process_time() - s) * 1000)';
  check('Python: import deshkit', python(start), 100, 'ms');
} finally {
  rmSync(dir, { recursive: true });
}
for (const { what, value, limit, unit } of results) {
  console.log(`${value <= limit ? 'ok  ' : 'OVER'}  ${what}: ${value} ${unit} (limit ${limit})`);
}
process.exitCode = results.some((r) => r.value > r.limit) ? 1 : 0;
