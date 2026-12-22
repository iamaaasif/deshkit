// Fill in the results of new vector cases with the JavaScript library: node tools/make-vectors.mjs <file>
// Cases that already have a result are never touched. A person reviews every new result before it is committed.
import { readFileSync, writeFileSync } from 'node:fs';
import { call } from '../packages/js/test/call.ts';

const snake = (s) => s.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
const toSnake = (v) =>
  Array.isArray(v)
    ? v.map(toSnake)
    : v !== null && typeof v === 'object'
      ? Object.fromEntries(Object.entries(v).map(([k, x]) => [snake(k), toSnake(x)]))
      : v;

/** Keep only the named keys. `place.id` keeps one key of an inner object. */
function some(value, paths) {
  const out = {};
  for (const path of paths) {
    const [key, inner] = path.split('.');
    if (inner) out[key] = { ...out[key], [inner]: value[key][inner] };
    else out[key] = value[key];
  }
  return out;
}

for (const path of process.argv.slice(2)) {
  const file = JSON.parse(readFileSync(path, 'utf8'));
  for (const c of file.cases) {
    if ('expect' in c || 'error' in c) continue;
    try {
      const value = toSnake(call(c));
      const pick = (v) => (c.only ? some(v, c.only) : v);
      c.expect = Array.isArray(value) ? value.map(pick) : pick(value);
    } catch (e) {
      if (!e.kind) throw e;
      c.error = e.kind;
    }
    delete c.only;
  }
  const lines = file.cases.map((c) => `    ${JSON.stringify(c)}`).join(',\n');
  writeFileSync(path, `{\n  "area": ${JSON.stringify(file.area)},\n  "cases": [\n${lines}\n  ]\n}\n`);
}
