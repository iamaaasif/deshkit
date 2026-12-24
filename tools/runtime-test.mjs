// Run the shared test cases with the built package outside Node.js. Needs: pnpm build.
//   node tools/runtime-test.mjs [node] [bun] [deno] [browser]
// Bun and Deno run in Docker. The browser is Chrome or Chromium; CHROME can name another one.
import { execFile } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { rolldown } from 'rolldown';

const root = new URL('..', import.meta.url).pathname;
const run = async (command, args) =>
  (await promisify(execFile)(command, args, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 })).stdout.trim();
const docker = (image, ...args) =>
  run('docker', [
    'run',
    '--rm',
    '--network',
    'none',
    '--memory',
    '1g',
    '-v',
    `${root}:/repo:ro`,
    '-w',
    '/repo',
    image,
    ...args,
  ]);

async function browser() {
  const dir = mkdtempSync(join(tmpdir(), 'deshkit-browser-'));
  try {
    const vectors = `${root}conformance/vectors/`;
    const cases = readdirSync(vectors).flatMap((f) => JSON.parse(readFileSync(vectors + f, 'utf8')).cases);
    const entry = join(dir, 'entry.ts');
    writeFileSync(join(dir, 'cases.json'), JSON.stringify(cases));
    writeFileSync(
      entry,
      `import cases from './cases.json';
      import { runCases } from '${root}tools/runtime/cases.ts';
      document.body.textContent = 'RESULT ' + runCases(cases) + ' END';`,
    );
    const bundle = await rolldown({ input: entry, platform: 'browser' });
    const { output } = await bundle.generate({ format: 'iife' });
    const script = output[0].code.replaceAll('</script', '<\\/script');
    writeFileSync(join(dir, 'index.html'), `<!doctype html><meta charset="utf-8"><body><script>${script}</script>`);
    const args = ['--headless', '--no-sandbox', '--disable-gpu', `--user-data-dir=${dir}/profile`];
    const page = await run(process.env.CHROME ?? 'google-chrome', [...args, '--dump-dom', `file://${dir}/index.html`]);
    // The program itself has these words too, so look only behind it.
    return /RESULT (.*) END/.exec(page.split('</script>').at(-1))?.[1] ?? 'no result';
  } finally {
    rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
  }
}

const RUNTIMES = {
  node: () => run('node', ['tools/runtime/server.ts']),
  bun: () => docker('oven/bun:1-slim', 'bun', 'tools/runtime/server.ts'),
  deno: () =>
    docker(
      'denoland/deno:latest',
      'run',
      '--allow-read',
      '--no-lock',
      '--node-modules-dir=none',
      'tools/runtime/server.ts',
    ),
  browser,
};
const chosen = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(RUNTIMES);
for (const name of chosen) {
  const result = await RUNTIMES[name]().catch((error) => `failed: ${error.stdout || error.stderr || error.message}`);
  console.log(`${name.padEnd(8)} ${result}`);
  if (!result.endsWith(' 0 wrong')) process.exitCode = 1;
}
