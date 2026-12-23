// Check the licences of the packages that people get from us, and write THIRD_PARTY_NOTICES.md.
//   node tools/licences.mjs [--check]
import { existsSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const ALLOWED = ['MIT', 'ISC', '0BSD', 'BSD-2-Clause', 'BSD-3-Clause', 'Apache-2.0', 'BlueOak-1.0.0'];
const json = (path) => JSON.parse(readFileSync(path, 'utf8'));

/** The real folder of an installed package, looked up from the package that needs it, as Node.js does. */
function find(name, from) {
  for (let dir = from; dir.length >= root.length - 1; dir = join(dir, '..')) {
    const found = join(dir, 'node_modules', name);
    if (existsSync(join(found, 'package.json'))) return realpathSync(found);
  }
  throw new Error(`${name} is not installed (needed by ${from})`);
}

/** Every package that `folder` needs to run, except our own. */
function needs(folder, all = new Map()) {
  for (const name of Object.keys(json(join(folder, 'package.json')).dependencies ?? {})) {
    if (name === 'deshkit' || name.startsWith('@deshkit/')) continue;
    const place = find(name, folder);
    const { version, license, repository } = json(join(place, 'package.json'));
    if (all.has(name)) continue;
    const file = readdirSync(place).find((f) => /^licen[cs]e/i.test(f));
    const text = file ? readFileSync(join(place, file), 'utf8').trim() : null;
    all.set(name, { version, license, text, url: String(repository?.url ?? repository ?? '') });
    needs(place, all);
  }
  return all;
}

const problems = [];
for (const path of ['packages/js', 'packages/boundaries']) {
  if (needs(join(root, path)).size) problems.push(`${path} must not need other packages`);
}
const mcp = needs(join(root, 'packages/mcp'));
const server = needs(join(root, 'api/server'));
for (const [name, { license, text }] of [...mcp, ...server]) {
  if (!ALLOWED.includes(license)) problems.push(`${name} has the licence ${license}, which is not on the list`);
  if (server.has(name) && !text) problems.push(`${name} has no licence text`);
}

const texts = Map.groupBy([...server].sort(), ([, { text }]) => text);
const notices = `# Third-party notices

Deshkit's own licences are in [LICENSE](LICENSE) (code) and [LICENSE-DATA](LICENSE-DATA) (data). The sources of the data and their licences are
in the ATTRIBUTION.md of each package.

The Docker image and the file \`main.mjs\` of the API server contain the packages below. The libraries for JavaScript, Python
and PHP contain no code of others.

The Docker image also has Alpine Linux with its packages, among them Node.js (MIT and the licences of what it includes). \`apk info -L
nodejs\` and \`apk list -I\` in the image list them with their licences, and each release has a bill of materials.

${[...texts]
  .map(
    ([text, packages]) =>
      `## ${packages.map(([name]) => name).join(', ')}\n\n${packages.map(([, p]) => p.license)[0]}\n\n\`\`\`text\n${text}\n\`\`\``,
  )
  .join('\n\n')}
`;
const file = join(root, 'THIRD_PARTY_NOTICES.md');
if (process.argv.includes('--check')) {
  if (!existsSync(file) || readFileSync(file, 'utf8') !== notices)
    problems.push('THIRD_PARTY_NOTICES.md is out of date; run: node tools/licences.mjs');
} else writeFileSync(file, notices);
for (const line of problems) console.log(line);
console.log(`mcp needs ${mcp.size} packages, the API server contains ${server.size}, ${problems.length} problems`);
process.exitCode = problems.length ? 1 : 0;
