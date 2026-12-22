/**
 * Write the static API: node api/server/src/static.ts [folder]
 * Every route of the server that has `every` becomes files under /v1/, with the same address and the same content.
 */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DATA_VERSION } from 'deshkit';
import { stringify } from 'yaml';
import * as z from 'zod';
import { openApi } from './openapi.ts';
import { type Route, routes } from './routes.ts';

/** Path and content of each file. */
export function* files(): Generator<[path: string, content: string]> {
  const still = routes.filter((r) => r.every);
  for (const route of still) {
    for (const given of route.every?.() ?? []) {
      const path = route.path.replace(/\{(\w+)\}/g, (_, name: string) => given[name] as string);
      yield [`${path}.json`, JSON.stringify({ data_version: DATA_VERSION, data: route.answer(input(route, given)) })];
    }
  }
  yield [
    '/openapi.yaml',
    stringify(openApi(still, { static: true, version: DATA_VERSION }), { aliasDuplicateObjects: false }),
  ];
  // Cloudflare Pages and Netlify read this file. GitHub Pages sends open CORS headers by itself.
  yield [
    '/_headers',
    '/v1/*\n  Access-Control-Allow-Origin: *\n  Cache-Control: public, max-age=86400\n  X-Content-Type-Options: nosniff\n',
  ];
}

function input(route: Route, given: Record<string, string>): never {
  const params = Object.fromEntries(
    Object.entries(given).map(([name, text]) => [name, name === 'year' ? Number(text) : text]),
  );
  return { params: (route.params ?? z.strictObject({})).parse(params), query: route.query?.parse({}) ?? {} } as never;
}

export function build(folder: string): number {
  // Only our own part of the folder is cleared, so a wrong path cannot delete anything else.
  rmSync(join(folder, 'v1'), { recursive: true, force: true });
  let count = 0;
  for (const [path, content] of files()) {
    const file = join(folder, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content);
    count += 1;
  }
  return count;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const folder = process.argv[2] ?? fileURLToPath(new URL('../dist/static', import.meta.url));
  console.log(`${build(folder)} files in ${folder}`);
}
