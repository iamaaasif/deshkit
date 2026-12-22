import { createHash, timingSafeEqual } from 'node:crypto';
import { rateLimit } from '@deshkit/shared';
import {
  createMcpHandler,
  hostHeaderValidationResponse,
  localhostAllowedHostnames,
  localhostAllowedOrigins,
  originValidationResponse,
} from '@modelcontextprotocol/server';
import { type Context, Hono } from 'hono';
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
}

/** Only this machine may connect, and websites open in its browser may not. */
export const LOCAL: Pick<HttpOptions, 'hosts' | 'origins'> = {
  hosts: localhostAllowedHostnames(),
  origins: localhostAllowedOrigins(),
};

const hash = (text: string): Buffer => createHash('sha256').update(text).digest();

/** The server over HTTP: `/mcp` for clients and `/healthz` for whoever keeps it running. */
export function createHttpApp(options: HttpOptions = {}): Hono {
  const { perMinute = 120, token, hosts, origins, clientOf = () => 'all' } = options;
  const limit = perMinute > 0 ? rateLimit(perMinute) : null;
  const wanted = token ? hash(`Bearer ${token}`) : null;
  const handler = createMcpHandler(() => createServer(), {
    maxRequestBodySize: 64 * 1024,
    // Nothing here ever changes while it runs, so there is little to listen for.
    maxSubscriptions: 100,
    // Errors can have parts of a request in them, so only their kind is logged.
    onerror: (error) => console.error(JSON.stringify({ error: error.name })),
  });
  const app = new Hono();
  app.get('/healthz', (c) => c.json({ status: 'ok' }));
  app.all('/mcp', async (c) => {
    const request = c.req.raw;
    const refused =
      (hosts && hostHeaderValidationResponse(request, hosts)) ??
      (origins && originValidationResponse(request, origins));
    if (refused) return refused;
    const wait = limit?.take(clientOf(c)) ?? 0;
    if (wait) return c.json({ error: 'too many requests' }, 429, { 'Retry-After': String(wait) });
    // The hashes have the same length, so the time it takes says nothing about the token.
    if (wanted && !timingSafeEqual(hash(c.req.header('Authorization') ?? ''), wanted)) {
      return c.json({ error: 'a bearer token is needed' }, 401, { 'WWW-Authenticate': 'Bearer' });
    }
    return handler.fetch(request);
  });
  return app;
}
