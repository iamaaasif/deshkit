// Run the examples in the documentation and compare what they print with what the page says.
//
//   node tools/docs-test.mjs [--php] [files]     (needs: pnpm build; --php needs Docker)
//
// In a js, python or php block, `// text` or `# text` after a line that prints is what it must print.
// In a console block, the lines after `$ deshkit ...` are what the command must print, up to a line with only `...`.
// A block with `<!-- not run: reason -->` on the line before it is skipped, and its reason is listed.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
const withPhp = process.argv.includes('--php');
const named = process.argv.slice(2).filter((a) => a !== '--php');
const listed = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '*.md', '*.mdx'], {
  cwd: root,
  encoding: 'utf8',
});
const files = named.length ? named : listed.split('\n').filter((f) => f && !/^docs\/(superpowers|decisions)\//.test(f));

mkdirSync(join(root, '.tmp'), { recursive: true });
const dir = mkdtempSync(join(root, '.tmp/docs-'));
mkdirSync(join(dir, 'node_modules/@deshkit'), { recursive: true });
symlinkSync(join(root, 'packages/js'), join(dir, 'node_modules/deshkit'));
symlinkSync(join(root, 'packages/boundaries'), join(dir, 'node_modules/@deshkit/boundaries'));

const PRINTS = {
  js: /console\.log\(.*\);?\s+\/\/ (.*)$/,
  python: /print\(.*\)\s+# (.*)$/,
  php: /echo .*;\s+\/\/ (.*)$/,
};
const RUN = {
  js(code) {
    writeFileSync(join(dir, 'example.mjs'), code);
    return execFileSync('node', [join(dir, 'example.mjs')], { cwd: dir, encoding: 'utf8' });
  },
  python(code) {
    return execFileSync('uv', ['run', '-q', '--project', 'packages/python', 'python', '-c', code], {
      cwd: root,
      encoding: 'utf8',
    });
  },
  php(code) {
    // Each echo gets a line of its own, so that the output can be compared line by line.
    const lines = code.replace(/^<\?php\s*/, '').replace(/^(echo .*);(\s+\/\/ .*)$/gm, '$1, "\\n";$2');
    writeFileSync(join(dir, 'example.php'), `<?php require '/repo/packages/php/vendor/autoload.php';\n${lines}`);
    const args = [relative(root, dir), 'php', 'example.php'];
    return execFileSync('tools/php.sh', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  },
};

const problems = [];
const skipped = [];
let ran = 0;
function compare(where, printed, wanted) {
  ran++;
  const got = printed
    .trimEnd()
    .split('\n')
    .map((l) => l.trimEnd());
  if (wanted.at(-1) === '...') {
    wanted = wanted.slice(0, -1);
    got.length = Math.min(got.length, wanted.length);
  }
  if (got.join('\n') !== wanted.join('\n'))
    problems.push(`${where}\n  page:    ${wanted.join('\n           ')}\n  program: ${got.join('\n           ')}`);
}

for (const file of files) {
  const text = readFileSync(join(root, file), 'utf8');
  for (const match of text.matchAll(/^( *)```(\w+)\n([\s\S]*?)^ *```$/gm)) {
    const [, indent, lang, body] = match;
    const where = `${file}:${text.slice(0, match.index).split('\n').length}`;
    const reason = /<!-- not run: (.*?) -->\s*$/.exec(text.slice(0, match.index));
    const code = body.replaceAll(new RegExp(`^${indent}`, 'gm'), '');
    if (lang !== 'console' && !RUN[lang]) continue;
    if (reason) {
      skipped.push(`${where}: ${reason[1]}`);
      continue;
    }
    if (lang === 'php' && !withPhp) {
      skipped.push(`${where}: php, run with --php`);
      continue;
    }
    try {
      if (lang === 'console') {
        for (const part of code.split(/^\$ /m).slice(1)) {
          const [command, ...wanted] = part.trimEnd().split('\n');
          if (!command.startsWith('deshkit ')) throw new Error(`not a deshkit command: ${command}`);
          const args = [...command.slice(8).matchAll(/"([^"]*)"|(\S+)/g)].map((m) => m[1] ?? m[2]);
          compare(
            `${where} ${command}`,
            execFileSync('node', ['packages/js/dist/bin.mjs', ...args], { cwd: root, encoding: 'utf8' }),
            wanted,
          );
        }
      } else {
        const wanted = code.split('\n').flatMap((l) => PRINTS[lang].exec(l)?.[1] ?? []);
        if (!wanted.length) throw new Error('the example prints nothing that can be checked');
        compare(where, RUN[lang](code), wanted);
      }
    } catch (error) {
      problems.push(`${where}: ${[error.stderr, error.stdout].join(' ').trim().slice(0, 600) || error.message}`);
    }
  }
}
rmSync(dir, { recursive: true });
for (const line of skipped) console.log(`skipped  ${line}`);
for (const line of problems) console.log(`WRONG    ${line}`);
console.log(`${ran} examples ran, ${problems.length} wrong, ${skipped.length} skipped`);
process.exitCode = problems.length ? 1 : 0;
