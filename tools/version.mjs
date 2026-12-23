// Give every package the same version: node tools/version.mjs 1.2.3
// Or check that they all have the same one: node tools/version.mjs --check
// The version of the data is another one, in data/VERSION. Composer packages have theirs in the Git tag.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const root = new URL('..', import.meta.url).pathname;
const JSON_FILES = ['js', 'boundaries', 'shared', 'mcp'].map((p) => `packages/${p}/package.json`);
const FILES = {
  ...Object.fromEntries([...JSON_FILES, 'api/server/package.json'].map((f) => [f, /^( {2}"version": ")([^"]+)/gm])),
  'packages/mcp/server.json': /("version": ")([^"]+)/g,
  'packages/python/pyproject.toml': /^(version = ")([^"]+)/gm,
  'packages/python/uv.lock': /(name = "deshkit"\nversion = ")([^"]+)/g,
};
const [wanted] = process.argv.slice(2);
if (wanted !== '--check' && !/^\d+\.\d+\.\d+(-[a-z]+\.\d+)?$/.test(wanted ?? '')) {
  throw new Error('usage: node tools/version.mjs 1.2.3 | --check');
}
const found = new Map();
for (const [file, pattern] of Object.entries(FILES)) {
  const text = readFileSync(root + file, 'utf8');
  const versions = [...text.matchAll(pattern)].map((m) => m[2]);
  if (!versions.length) throw new Error(`${file} has no version`);
  if (wanted !== '--check') writeFileSync(root + file, text.replace(pattern, `$1${wanted}`));
  for (const version of versions) found.set(version, [...(found.get(version) ?? []), file]);
}
if (wanted === '--check') {
  const [version] = found.keys();
  if (found.size > 1) throw new Error(`different versions: ${JSON.stringify(Object.fromEntries(found), null, 2)}`);
  // 1.2.3-rc.1 is a trial of 1.2.3, so it needs no entry of its own.
  const release = version.split('-')[0];
  if (!readFileSync(`${root}CHANGELOG.md`, 'utf8').includes(`\n## ${release}`))
    throw new Error(`CHANGELOG.md has no ${release}`);
  console.log(`every package has the version ${version}`);
} else {
  execFileSync('uv', ['lock', '--check'], { cwd: `${root}packages/python`, stdio: 'inherit' });
  console.log(`now ${wanted}. Write what changed in CHANGELOG.md`);
}
