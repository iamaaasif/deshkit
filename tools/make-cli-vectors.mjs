// Fill in the output of new command line cases in conformance/cli.json. Existing results are never touched.
// A person reviews every new result before it is committed.
import { readFileSync, writeFileSync } from 'node:fs';
import { main } from '../packages/js/src/cli.ts';

const path = new URL('../conformance/cli.json', import.meta.url);
const cases = JSON.parse(readFileSync(path, 'utf8'));
for (const c of cases) {
  if ('status' in c) continue;
  let stdout = '';
  c.status = main(
    c.args,
    (s) => (stdout += s),
    () => {},
  );
  c.stdout = stdout;
}
writeFileSync(path, `[\n${cases.map((c) => `  ${JSON.stringify(c)}`).join(',\n')}\n]\n`);
