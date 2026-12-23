// Change the address of the repository everywhere: node tools/set-repository.mjs owner/name
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const root = new URL('..', import.meta.url).pathname;
const [next] = process.argv.slice(2);
if (!/^[\w-]+\/[\w.-]+$/.test(next ?? '')) throw new Error('usage: node tools/set-repository.mjs owner/name');
const old = /github\.com\/([\w-]+\/[\w.-]+)'/.exec(readFileSync(`${root}docs/site/repository.ts`, 'utf8'))[1];

const files = execFileSync('git', ['grep', '-lIE', `(github\\.com/|io\\.github\\.|ghcr\\.io/)`], {
  cwd: root,
  encoding: 'utf8',
});
let changed = 0;
for (const file of files.trim().split('\n')) {
  if (/^(pnpm-lock|docs\/(superpowers|decisions)\/|tools\/set-repository)/.test(file)) continue;
  const text = readFileSync(root + file, 'utf8');
  const out = text
    .replaceAll(`github.com/${old}`, `github.com/${next}`)
    .replaceAll(`io.github.${old}`, `io.github.${next}`)
    .replaceAll(`ghcr.io/${old.split('/')[0]}/`, `ghcr.io/${next.split('/')[0].toLowerCase()}/`);
  if (out === text) continue;
  writeFileSync(root + file, out);
  changed++;
}
console.log(`${old} -> ${next} in ${changed} files. Now run: node tools/docs-reference.ts`);
