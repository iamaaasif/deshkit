// Start an installed server the two ways that people do, and talk to it with both protocol versions.
// Usage: node packages/mcp/test/smoke.mjs <path to bin.mjs>
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';

const bin = process.argv[2];

async function use(transport, version) {
  const mode = version === '2025-11-25' ? 'legacy' : { pin: version };
  const client = new Client({ name: 'smoke', version: '1' }, { versionNegotiation: { mode } });
  await client.connect(transport);
  assert.equal(client.getNegotiatedProtocolVersion(), version);
  assert.equal((await client.listTools()).tools.length, 16);
  const call = async (name, input) => (await client.callTool({ name, arguments: input })).content[0].text;
  assert.match(await call('nearest_place', { lat: 23.7508, lon: 90.3934 }), /Dhaka North City Corporation/);
  assert.match(await call('convert_date', { gregorian: '2026-04-14' }), /1 Boishakh 1433/);
  assert.match(await call('get_population', { id: 'ds-2019' }), /6,212,216/);
  const { contents } = await client.readResource({ uri: 'deshkit://datasets/banks' });
  assert.equal(JSON.parse(contents[0].text).rows.length, 63);
  await client.close();
}

const versions = ['2026-07-28', '2025-11-25'];
for (const version of versions) {
  await use(new StdioClientTransport({ command: process.execPath, args: [bin] }), version);
}

const env = { ...process.env, DESHKIT_MCP_TOKEN: 'smoke' };
const server = spawn(process.execPath, [bin, '--http', '--port', '0'], { env, stdio: ['ignore', 'inherit', 'pipe'] });
try {
  const [line] = await once(server.stderr.setEncoding('utf8'), 'data');
  const url = new URL(/http:\S+/.exec(line)[0]);
  assert.equal((await fetch(new URL('/healthz', url))).status, 200);
  assert.equal((await fetch(url, { method: 'POST' })).status, 401);
  const requestInit = { headers: { Authorization: 'Bearer smoke' } };
  for (const version of versions) await use(new StreamableHTTPClientTransport(url, { requestInit }), version);
} finally {
  server.kill();
}
const wrong = spawn(process.execPath, [bin, '--http', '--port', 'x'], { stdio: 'ignore' });
assert.deepEqual(await once(wrong, 'exit'), [2, null]);
console.log('mcp: works over stdio and HTTP with both protocol versions');
