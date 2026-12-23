#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { clientAddress, listed } from '@deshkit/shared';
import { type HttpBindings, serve } from '@hono/node-server';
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
  const local = /^(127\.[0-9.]+|::1|localhost)$/.test(host);
  const proxies = whole('trusted-proxies', options['trusted-proxies'], 0, 10);
  const named = listed(options['allowed-hosts']);
  const hosts = named.length ? named : local ? [...(LOCAL.hosts ?? []), host] : undefined;
  const token = process.env.DESHKIT_MCP_TOKEN;
  if (token !== undefined && !token.trim()) stop('DESHKIT_MCP_TOKEN is empty. Give it a value, or unset it');
  if (!hosts) {
    console.error(
      'deshkit-mcp: without --allowed-hosts, a website open in a browser on this network can use this server',
    );
  }
  const app = createHttpApp({
    ...(local ? LOCAL : {}),
    ...(hosts ? { hosts } : {}),
    perMinute: whole('rate-limit', options['rate-limit'], 120, 1_000_000),
    token,
    whenOver: (c, over) => (c.env as HttpBindings).outgoing.once('close', over),
    clientOf: (c) => clientAddress(getConnInfo(c).remote.address, c.req.header('X-Forwarded-For'), proxies),
  });
  const server = serve(
    {
      fetch: app.fetch,
      hostname: host,
      port: whole('port', options.port, 8787, 65_535),
      serverOptions: {
        requestTimeout: 15_000,
        headersTimeout: 10_000,
        connectionsCheckingInterval: 2_000,
        maxHeaderSize: 8_192,
      },
    },
    ({ port }) =>
      console.error(`deshkit-mcp ${VERSION} on http://${host.includes(':') ? `[${host}]` : host}:${port}/mcp`),
  );
  // A client that reads nothing for this long is cut off. Open streams send something every 15 seconds.
  server.setTimeout(20_000);
  for (const signal of ['SIGINT', 'SIGTERM'] as const) {
    process.on(signal, () => {
      server.close(() => process.exit(0));
      setTimeout(() => process.exit(0), 5_000).unref();
    });
  }
} else {
  serveStdio(() => createServer());
}
