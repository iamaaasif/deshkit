import { openLimit, type RateLimit, rateLimit } from '@deshkit/shared';
import { DATA_VERSION, DeshkitError, type ErrorKind } from 'deshkit';
import { type Context, Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { cors } from 'hono/cors';
import { secureHeaders } from 'hono/secure-headers';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import * as z from 'zod';
import { openApi } from './openapi.ts';
import { type Route, routes } from './routes.ts';

export interface LogLine {
  method: string;
  /** The route, such as `/v1/search`, never the address: that could have what someone submitted. */
  route: string;
  status: number;
  ms: number;
}

type Env = { Variables: { route?: string } };

export interface AppOptions {
  version: string;
  /** Requests a minute for each client. 0 turns the limit off. */
  perMinute?: number;
  /** Largest body in bytes. */
  maxBody?: number;
  /** Websites whose pages may send POST requests. Every website may read. */
  postOrigins?: string[];
  clientOf?: (c: Context) => string;
  /** Answers that one client may leave unread at the same time. Only used together with `whenOver`. */
  maxOpen?: number;
  /** Call `over` when the answer was sent, or the client has gone. */
  whenOver?: (c: Context, over: () => void) => void;
  log?: (line: LogLine) => void;
}

type Kind = ErrorKind | 'method_not_allowed' | 'too_large' | 'too_many_requests' | 'internal';
const TITLES: Record<number, string> = {
  400: 'Bad request',
  404: 'Not found',
  405: 'Method not allowed',
  413: 'Body too large',
  429: 'Too many requests',
  500: 'Server error',
};
const NOT_FOUND: Kind[] = ['not_found', 'year_not_covered'];

function problem(c: Context, status: ContentfulStatusCode, kind: Kind, detail: string): Response {
  c.header('Cache-Control', 'no-store');
  c.header('Content-Type', 'application/problem+json');
  return c.body(JSON.stringify({ title: TITLES[status], status, detail, kind }), status);
}

const bad = (detail: string): DeshkitError => new DeshkitError('invalid_argument', detail);

/** Turn the text of path and query parameters into the types their schema has, then check them. */
function reader(schema: z.ZodObject): (given: Iterable<[string, string]>) => unknown {
  const { properties = {} } = z.toJSONSchema(schema, { io: 'input' }) as {
    properties?: Record<string, { type?: string }>;
  };
  return (given) => {
    const values = new Map<string, unknown>();
    for (const [name, text] of given) {
      if (values.has(name)) throw bad(`${name} is given twice`);
      const type = Object.hasOwn(properties, name) ? properties[name]?.type : undefined;
      if ((type === 'number' || type === 'integer') && /^[+-]?[0-9]{1,15}(\.[0-9]{1,15})?$/.test(text)) {
        values.set(name, Number(text));
      } else if (type === 'boolean' && (text === 'true' || text === 'false')) values.set(name, text === 'true');
      else values.set(name, text);
    }
    return check(schema, Object.fromEntries(values));
  };
}

function check(schema: z.ZodType, value: unknown): unknown {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  const [issue] = result.error.issues;
  const where = issue?.path.join('.');
  throw bad(`${where ? `${where}: ` : ''}${issue?.message ?? 'not valid'}`);
}

/** Finished answers that are kept in memory, for the addresses that are also static files. */
const MOST_KEPT = 2_000;

/** Read a request, answer it, and wrap the answer. */
function handler(
  route: Route,
  kept: Map<string, Uint8Array<ArrayBuffer>>,
  etag: string,
): (c: Context) => Promise<Response> {
  const files = new Set(
    route.every?.().map((given) => route.path.replace(/\{(\w+)\}/g, (_, name: string) => given[name] as string)),
  );
  const readParams = route.params && reader(route.params);
  const readQuery = reader(route.query ?? z.strictObject({}));
  return async (c) => {
    // Only the addresses of files are kept. Others can be written in many ways, such as /v1/districts/2019.
    const key = !c.req.url.includes('?') && files.has(c.req.path) ? c.req.path : null;
    const ready = key === null ? undefined : kept.get(key);
    if (ready !== undefined) return send(c, route, ready, etag);
    const input: Record<string, unknown> = {};
    if (readParams) input.params = readParams(Object.entries(c.req.param()));
    input.query = readQuery(new URL(c.req.url).searchParams);
    if (route.body) {
      if (!/^application\/json\s*(;|$)/i.test(c.req.header('Content-Type') ?? '')) {
        throw bad('the body must be JSON, with Content-Type: application/json');
      }
      const body: unknown = await c.req.json().catch((error) => {
        if (error instanceof SyntaxError) throw bad('the body is not valid JSON');
        if (error instanceof Error && error.name === 'BodyLimitError') throw error;
        throw bad('the body did not arrive'); // the client left, or was too slow
      });
      input.body = check(route.body, body);
    }
    const data = route.answer(input as never);
    const body = new TextEncoder().encode(JSON.stringify({ data_version: DATA_VERSION, data }));
    if (key !== null) {
      if (kept.size >= MOST_KEPT) kept.delete(kept.keys().next().value as string);
      kept.set(key, body);
    }
    return send(c, route, body, etag);
  };
}

function send(c: Context, route: Route, body: Uint8Array<ArrayBuffer>, etag: string): Response {
  // Files change once a day at most. Computed answers get a shorter time, as fixes to the code can change them.
  c.header('Cache-Control', route.method === 'post' ? 'no-store' : `public, max-age=${route.every ? 86_400 : 3_600}`);
  if (route.method === 'get') {
    c.header('ETag', etag);
    const theirs = c.req.header('If-None-Match')?.split(',') ?? [];
    if (theirs.some((t) => t.trim().replace(/^W\//, '') === etag)) return c.body(null, 304);
  }
  c.header('Content-Type', 'application/json');
  return c.body(body);
}

export function createApp(options: AppOptions): Hono<Env> {
  const { version, perMinute = 300, maxBody = 512 * 1024, postOrigins = [], clientOf = () => 'all', log } = options;
  const { maxOpen = 50, whenOver } = options;
  // Addresses work with and without `.json`, so the static files and the server have the same ones.
  const app = new Hono<Env>({ getPath: (request) => new URL(request.url).pathname.replace(/\.json$/, '') });
  const etag = `"${version}-${DATA_VERSION}"`;
  const limit: RateLimit | null = perMinute > 0 ? rateLimit(perMinute) : null;
  const open = openLimit(maxOpen);

  app.use(async (c, next) => {
    const start = performance.now();
    await next();
    log?.({
      method: c.req.method,
      route: c.get('route') ?? '(none)',
      status: c.res.status,
      ms: Math.round((performance.now() - start) * 10) / 10,
    });
  });
  app.use(
    secureHeaders({
      contentSecurityPolicy: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] },
      crossOriginResourcePolicy: 'cross-origin',
      referrerPolicy: 'no-referrer',
      strictTransportSecurity: 'max-age=31536000',
    }),
  );
  const headers = {
    allowMethods: ['GET', 'HEAD', 'POST'],
    allowHeaders: ['Content-Type', 'If-None-Match'],
    exposeHeaders: ['ETag', 'Retry-After'],
    maxAge: 86_400,
  };
  // Two of them, because a list of websites adds `Vary: Origin`. For reading that is wrong, and it makes Hono copy each
  // answer: a client that asks for a large file many times and reads nothing would then fill the memory.
  const reading = cors({ ...headers, origin: '*' });
  const sending = cors({ ...headers, origin: (origin) => (postOrigins.includes(origin) ? origin : null) });
  app.use((c, next) =>
    ((c.req.header('Access-Control-Request-Method') ?? c.req.method) === 'POST' ? sending : reading)(c, next),
  );
  app.get('/healthz', (c) => {
    c.set('route', '/healthz');
    c.header('Cache-Control', 'no-store');
    return c.json({ status: 'ok' });
  });
  app.use(async (c, next) => {
    const client = clientOf(c);
    const wait = limit?.take(client) ?? 0;
    if (wait) {
      c.header('Retry-After', String(wait));
      return problem(c, 429, 'too_many_requests', `try again in ${wait} seconds`);
    }
    if (whenOver) {
      const over = open.start(client);
      if (!over) {
        c.header('Retry-After', '1');
        return problem(c, 429, 'too_many_requests', `read the ${maxOpen} answers you asked for first`);
      }
      whenOver(c, over);
    }
    return next();
  });
  app.use(bodyLimit({ maxSize: maxBody, onError: (c) => problem(c, 413, 'too_large', `at most ${maxBody} bytes`) }));

  const document = openApi(routes, { version });
  app.get('/openapi', (c) => {
    c.set('route', '/openapi');
    return c.json(document);
  });
  const kept = new Map<string, Uint8Array<ArrayBuffer>>();
  for (const route of routes) {
    const answer = handler(route, kept, etag);
    app.on(route.method.toUpperCase(), route.path.replace(/\{(\w+)\}/g, ':$1'), async (c) => {
      c.set('route', route.path);
      return answer(c);
    });
    app.all(route.path.replace(/\{(\w+)\}/g, ':$1'), (c) => {
      c.set('route', route.path);
      const allow = route.method === 'get' ? 'GET, HEAD' : 'POST';
      c.header('Allow', allow);
      return problem(c, 405, 'method_not_allowed', `this address takes ${allow}`);
    });
  }
  app.notFound((c) => problem(c, 404, 'not_found', 'there is nothing at this address; see /v1/index.json'));
  app.onError((error, c) => {
    if (error instanceof DeshkitError) {
      return problem(c, NOT_FOUND.includes(error.kind) ? 404 : 400, error.kind, error.message);
    }
    // The message could have part of a request in it, so only the kind of error is logged.
    console.error(JSON.stringify({ error: error.name, at: error.stack?.split('\n')[1]?.trim() }));
    return problem(c, 500, 'internal', 'something went wrong in the server');
  });
  return app;
}
