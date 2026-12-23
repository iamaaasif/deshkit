import { createHash, timingSafeEqual } from 'node:crypto';
import { openLimit, rateLimit } from '@deshkit/shared';
import {
  createMcpHandler,
  hostHeaderValidationResponse,
  localhostAllowedHostnames,
  localhostAllowedOrigins,
  originValidationResponse,
} from '@modelcontextprotocol/server';
import { type Context, Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { createServer } from './index.ts';

export interface HttpOptions {
  /** Requests a minute for each client. 0 turns the limit off. */
  perMinute?: number;
  /** When set, requests need `Authorization: Bearer` with this text. */
  token?: string;
  /** Names that the Host header may have. Leave out to accept every name. */
  hosts?: string[];
  /** Names of websites that may send requests from a browser. Leave out to accept every website. */
  origins?: string[];
  clientOf?: (c: Context) => string;
  /** Answers that one client may have open at the same time. Only used together with `whenOver`. */
  maxOpen?: number;
  /** Call `over` when the answer was sent, or the client has gone. */
  whenOver?: (c: Context, over: () => void) => void;
}

/** Only this machine may connect, and websites open in its browser may not. */
export const LOCAL: Pick<HttpOptions, 'hosts' | 'origins'> = {
  hosts: localhostAllowedHostnames(),
  origins: localhostAllowedOrigins(),
};

const MAX_BODY = 64 * 1024;
const hash = (text: string): Buffer => createHash('sha256').update(text).digest();

/** The server over HTTP: `/mcp` for clients and `/healthz` for whoever keeps it running. */
export function createHttpApp(options: HttpOptions = {}): Hono {
  const { perMinute = 120, token, hosts, origins, clientOf = () => 'all' } = options;
  const limit = perMinute > 0 ? rateLimit(perMinute) : null;
  const wanted = token ? hash(token) : null;
  const { maxOpen = 20, whenOver } = options;
  const open = openLimit(maxOpen);
  const handler = createMcpHandler(() => createServer(), {
    maxRequestBodySize: MAX_BODY,
    // Nothing here ever changes while it runs, so there is little to listen for. One client can have `maxOpen` of them.
    maxSubscriptions: 1000,
    // Errors can have parts of a request in them, so only their kind is logged.
    onerror: (error) => console.error(JSON.stringify({ error: error.name })),
  });
  const app = new Hono();
  app.get('/healthz', (c) => c.json({ status: 'ok' }));
  const tooLarge = (c: Context): Response => c.json({ error: `at most ${MAX_BODY} bytes` }, 413);
  app.use('/mcp', bodyLimit({ maxSize: MAX_BODY, onError: tooLarge }));
  app.all('/mcp', async (c) => {
    const request = c.req.raw;
    const refused =
      (hosts && hostHeaderValidationResponse(request, hosts)) ??
      (origins && originValidationResponse(request, origins));
    if (refused) return refused;
    const client = clientOf(c);
    const wait = limit?.take(client) ?? 0;
    if (wait) return c.json({ error: 'too many requests' }, 429, { 'Retry-After': String(wait) });
    // The hashes have the same length, so the time it takes says nothing about the token.
    if (
      wanted &&
      !timingSafeEqual(hash(/^Bearer +(.*)$/i.exec(c.req.header('Authorization') ?? '')?.[1] ?? ''), wanted)
    ) {
      return c.json({ error: 'a bearer token is needed' }, 401, { 'WWW-Authenticate': 'Bearer' });
    }
    if (whenOver) {
      const over = open.start(client);
      if (!over) return c.json({ error: 'too many open requests' }, 429, { 'Retry-After': '1' });
      whenOver(c, over);
    }
    if (request.method !== 'POST') return handler.fetch(request);
    // A list of calls is one request for the rate limit but up to 100 for the server. MCP has none since 2025-06-18.
    const text = await request.text();
    if (/^\s*\[/.test(text)) {
      return c.json({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'send one message at a time' } }, 400);
    }
    const { url, method, headers, signal } = request;
    return handler.fetch(new Request(url, { method, headers, signal, body: text }));
  });
  return app;
}
