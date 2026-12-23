// Run the examples and compare what they print with the file next to them. Needs: pnpm build, Docker for the PHP one.
//   node tools/examples-test.mjs [--write]     --write saves what they print now; read it before you commit it
// The React example is tested by vitest, and the Laravel one by packages/laravel/tests/ExampleTest.php.
import { execFile } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { promisify } from 'node:util';

const root = new URL('..', import.meta.url).pathname;
const uv = ['run', '-q', '--project', 'packages/python', 'python'];
const EXAMPLES = {
  'delivery-dates/output.txt': ['node', 'examples/delivery-dates/delivery-dates.mjs'],
  'census-join/output.txt': ['uv', ...uv, 'examples/census-join/census_join.py'],
  'mcp-transcript/transcript.md': ['node', 'examples/mcp-transcript/transcript.mjs'],
  'woocommerce-checkout/output.txt': ['tools/php.sh', 'examples/woocommerce-checkout', 'php', 'test.php'],
};
const results = await Promise.all(
  Object.entries(EXAMPLES).map(async ([name, [command, ...args]]) => {
    const file = `${root}examples/${name}`;
    try {
      const { stdout } = await promisify(execFile)(command, args, { cwd: root, encoding: 'utf8' });
      if (process.argv.includes('--write')) writeFileSync(file, stdout);
      const same = stdout === readFileSync(file, 'utf8');
      return same ? `ok     ${name}` : `WRONG  ${name} is not what the example prints:\n${stdout}`;
    } catch (error) {
      return `WRONG  ${name}: ${error.stderr || error.message}`;
    }
  }),
);
console.log(results.join('\n'));
process.exitCode = results.some((line) => line.startsWith('WRONG')) ? 1 : 0;
