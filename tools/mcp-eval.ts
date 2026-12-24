/**
 * How many of 35 questions about Bangladesh an assistant gets right, with and without the MCP server.
 *
 *   node tools/mcp-eval.ts --without '<command>' --with '<command>' [--limit N]
 *
 * A command is a program that reads a question from standard input and prints the answer. It makes up to 60 calls to
 * an assistant, which can cost money, so nothing runs it by itself. For Claude Code, after `pnpm build`:
 *
 *   --without 'claude -p --no-session-persistence --strict-mcp-config --tools ""'
 *   --with 'claude -p --no-session-persistence --strict-mcp-config --tools "" --allowedTools "mcp__deshkit__*" --mcp-config <file>'
 *
 * where <file> has {"mcpServers":{"deshkit":{"command":"node","args":["<repo>/packages/mcp/dist/bin.mjs"]}}}
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { answerHas } from './answer-has.ts';

interface Question {
  question: string;
  answer_has: (string | string[])[];
}

const text = { type: 'string' } as const;
const { values } = parseArgs({ options: { with: text, without: text, limit: text } });
const file = new URL('../packages/mcp/test/golden.json', import.meta.url);
const questions = (JSON.parse(readFileSync(file, 'utf8')) as Question[]).slice(0, Number(values.limit ?? 30));
const RULES =
  'Answer in one or two short sentences. Write dates as YYYY-MM-DD, but Bangla dates as day, month name and year in ' +
  'English. If you do not know, say so.';

/** An empty folder, so that the assistant cannot read the answers in this repository. */
const empty = mkdtempSync(join(tmpdir(), 'mcp-eval-'));

function ask(command: string, question: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, { shell: true, cwd: empty, timeout: 120_000, stdio: ['pipe', 'pipe', 'inherit'] });
    let answer = '';
    child.stdout.setEncoding('utf8').on('data', (part: string) => {
      answer += part;
    });
    child.on('error', reject);
    child.on('close', (code) =>
      code === 0 ? resolve(answer.trim()) : reject(new Error(`the command ended with ${code}`)),
    );
    child.stdin.on('error', () => {});
    child.stdin.end(`${RULES}\n\n${question}\n`);
  });
}

/** Ask everything, three questions at a time, and print what was wrong. */
async function score(name: string, command: string): Promise<string> {
  const right: boolean[] = [];
  const queue = [...questions.entries()];
  const worker = async (): Promise<void> => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const [i, q] = next;
      const answer = await ask(command, q.question);
      right[i] = answerHas(answer, q.answer_has);
      if (!right[i]) console.log(`[${name}] ${q.question}\n    ${answer.replaceAll('\n', ' ').slice(0, 300)}`);
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  return `${name}: ${right.filter(Boolean).length} of ${questions.length} right`;
}

try {
  const runs = Object.entries({ without: values.without, with: values.with }).filter(([, command]) => command);
  if (!runs.length) throw new Error("give --without '<command>', --with '<command>' or both");
  const lines: string[] = [];
  for (const [name, command] of runs) lines.push(await score(`${name} the server`, command as string));
  console.log(lines.join('\n'));
  console.log('Read the answers above before you quote these numbers: only certain words are checked.');
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
} finally {
  rmSync(empty, { recursive: true });
}
