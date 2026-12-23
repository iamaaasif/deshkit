// Check that every link inside the built documentation goes somewhere: node tools/site-check.mjs [base]
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const dist = new URL('../docs/site/dist', import.meta.url).pathname;
const base = (process.argv[2] ?? '/').replace(/\/?$/, '/');
const pages = readdirSync(dist, { recursive: true }).filter((f) => f.endsWith('.html'));
const html = new Map(pages.map((f) => [f, readFileSync(join(dist, f), 'utf8')]));
const problems = [];
let links = 0;
for (const [page, text] of html) {
  const here = new URL(base + page.replace(/index\.html$/, ''), 'http://site');
  for (const [, , raw] of text.matchAll(/ (href|src)="([^"]*)"/g)) {
    const target = new URL(raw.replaceAll('&amp;', '&'), here);
    if (target.host !== 'site' || !/^http/.test(target.protocol)) continue;
    links++;
    const inside = target.pathname.startsWith(base) ? decodeURIComponent(target.pathname.slice(base.length)) : null;
    let file = inside === null ? null : join(dist, inside);
    if (file && existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
    if (!file || !existsSync(file)) problems.push(`${page}: ${raw}`);
    else if (
      target.hash &&
      !html.get(file.slice(dist.length + 1))?.includes(`id="${decodeURIComponent(target.hash.slice(1))}"`)
    ) {
      problems.push(`${page}: ${raw} has no such heading`);
    }
  }
}
for (const line of problems) console.log(line);
console.log(`${pages.length} pages, ${links} links inside the site, ${problems.length} broken`);
process.exitCode = problems.length ? 1 : 0;
