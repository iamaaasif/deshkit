// For Node.js, Bun and Deno.
import { readdirSync, readFileSync } from 'node:fs';
import { runCases } from './cases.ts';

const dir = new URL('../../conformance/vectors/', import.meta.url);
const files = readdirSync(dir).map((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')));
const result = runCases(files.flatMap((f) => f.cases));
console.log(result);
process.exitCode = result.endsWith(' 0 wrong') ? 0 : 1;
