#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { clientAddress } from '@deshkit/shared';
import { serve } from '@hono/node-server';
import { getConnInfo } from '@hono/node-server/conninfo';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { createHttpApp, LOCAL } from './http.ts';
import { createServer, VERSION } from './index.ts';

const HELP = `deshkit-mcp ${VERSION}: Bangladesh reference data for AI assistants, over MCP

Usage:
  deshkit-mcp                     Talk over standard input and output. An assistant on this computer starts it so.
  deshkit-mcp --http [options]    Serve http://127.0.0.1:8787/mcp

Options for --http:
  --port N              Default 8787
  --host ADDRESS        Default 127.0.0.1, which only this computer can reach
  --rate-limit N        Requests a minute for each client. Default 120, 0 for no limit
  --trusted-proxies N   How many proxies of yours are in front. Default 0
  --allowed-hosts A,B   Names that the server may be called by

Set DESHKIT_MCP_TOKEN to ask every client for this bearer token.
It needs no network and no keys, and stores nothing.
`;

function stop(message: string): never {
  console.error(`deshkit-mcp: ${message}\nTry deshkit-mcp --help`);
  process.exit(2);
}

function whole(name: string, text: string | undefined, otherwise: number, max: number): number {
  if (text === undefined) return otherwise;
  const value = /^[0-9]{1,9}$/.test(text) ? Number(text) : Number.NaN;
  return value <= max ? value : stop(`--${name} must be a whole number from 0 to ${max}`);
}

const text = { type: 'string' } as const;
const flag = { type: 'boolean' } as const;
function read() {
  try {
    return parseArgs({
      options: {
        http: flag,
        help: { ...flag, short: 'h' },
        version: flag,
        port: text,
        host: text,
        'rate-limit': text,
        'trusted-proxies': text,
        'allowed-hosts': text,
      },
    }).values;
  } catch (error) {
    return stop((error as Error).message);
  }
}

const options = read();
if (options.help) console.log(HELP.trimEnd());
else if (options.version) console.log(VERSION);
else if (options.http) {
  const host = options.host ?? '127.0.0.1';
  const local = ['127.0.0.1', '::1', 'localhost'].includes(host);
  const proxies = whole('trusted-proxies', options['trusted-proxies'], 0, 10);
  const hosts = options['allowed-hosts']?.split(',').filter(Boolean);
  const app = createHttpApp({
    ...(local ? LOCAL : {}),
    ...(hosts ? { hosts } : {}),
    perMinute: whole('rate-limit', options['rate-limit'], 120, 1_000_000),
    token: process.env.DESHKIT_MCP_TOKEN,
    clientOf: (c) => clientAddress(getConnInfo(c).remote.address, c.req.header('X-Forwarded-For'), proxies),
  });
  const server = serve(
    {
      fetch: app.fetch,
      hostname: host,
      port: whole('port', options.port, 8787, 65_535),
      serverOptions: { requestTimeout: 15_000, headersTimeout: 10_000, maxHeaderSize: 8_192 },
    },
    ({ port }) =>
      console.error(`deshkit-mcp ${VERSION} on http://${host.includes(':') ? `[${host}]` : host}:${port}/mcp`),
  );
  for (const signal of ['SIGINT', 'SIGTERM'] as const) {
    process.on(signal, () => {
      server.close(() => process.exit(0));
      setTimeout(() => process.exit(0), 5_000).unref();
    });
  }
} else {
  serveStdio(() => createServer());
}
