import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { InMemoryTransport } from '@modelcontextprotocol/server';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { Ajv2020 } from 'ajv/dist/2020.js';
import { DATA_VERSION } from 'deshkit';
import type { Hono } from 'hono';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createHttpApp, LOCAL } from '../src/http.ts';
import { createServer } from '../src/index.ts';
import { golden } from './golden.ts';

const ENDPOINT = 'http://localhost:8787/mcp';
const throughApp =
  (app: Hono): typeof fetch =>
  async (input, init) => {
    const request = new Request(input as string, init);
    request.headers.set('Host', 'localhost:8787');
    return app.fetch(request);
  };

async function connect(over: string, version: string): Promise<Client> {
  const mode = version === '2025-11-25' ? ('legacy' as const) : { pin: version };
  const client = new Client({ name: 'test', version: '1' }, { versionNegotiation: { mode } });
  if (over === 'http') {
    const app = createHttpApp({ ...LOCAL, perMinute: 0 });
    await client.connect(new StreamableHTTPClientTransport(new URL(ENDPOINT), { fetch: throughApp(app) }));
  } else {
    const [here, there] = InMemoryTransport.createLinkedPair();
    serveStdio(() => createServer(), { transport: there });
    await client.connect(here);
  }
  return client;
}

describe.each([
  ['stdio', '2026-07-28'],
  ['stdio', '2025-11-25'],
  ['http', '2026-07-28'],
  ['http', '2025-11-25'],
])('over %s with %s', (over, version) => {
  let client: Client;
  beforeAll(async () => {
    client = await connect(over, version);
  });
  afterAll(() => client.close());

  it('says who it is and how to use it', () => {
    expect(client.getNegotiatedProtocolVersion()).toBe(version);
    expect(client.getServerVersion()?.name).toBe('deshkit');
    expect(client.getInstructions()).toContain('do not guess');
  });

  it('lists 14 tools that only read', async () => {
    const { tools } = await client.listTools();
    expect(tools).toHaveLength(14);
    for (const tool of tools) {
      expect(tool.annotations).toMatchObject({ readOnlyHint: true, idempotentHint: true, openWorldHint: false });
      expect(tool.outputSchema, tool.name).toBeDefined();
    }
  });

  it('answers every question in the shape that the tool promised', async () => {
    const { tools } = await client.listTools();
    const ajv = new Ajv2020({ strict: false, validateFormats: false });
    const checks = new Map(tools.map((t) => [t.name, ajv.compile(t.outputSchema as object)]));
    for (const { tool, input, text, error } of [
      ...golden,
      { tool: 'list_datasets', input: {}, text: `Deshkit data ${DATA_VERSION}`, error: false },
    ]) {
      const result = await client.callTool({ name: tool, arguments: input as never });
      const [content] = result.content as { type: string; text: string }[];
      expect(content?.text).toContain(text);
      expect(result.isError ?? false).toBe(error);
      if (error) continue;
      const check = checks.get(tool);
      expect(check?.(result.structuredContent), JSON.stringify(check?.errors)).toBe(true);
      expect(result.structuredContent).toMatchObject({
        data_version: DATA_VERSION,
        sources: expect.stringContaining('CC-BY-4.0'),
      });
    }
  });

  it('explains errors to the assistant', async () => {
    const say = async (name: string, input: Record<string, unknown>): Promise<string> => {
      const result = await client.callTool({ name, arguments: input });
      expect(result.isError).toBe(true);
      return (result.content as { text: string }[])[0]?.text ?? '';
    };
    expect(await say('get_place', { id: 'ds-9999' })).toContain('Use search_places');
    expect(await say('get_holidays', { year: 2035 })).toContain('do not guess');
    expect(await say('search_places', { query: 'Dhaka', levle: 'district' })).toContain('levle');
    expect(await say('search_places', { query: 'x'.repeat(5000) })).toContain('100');
  });

  it('reads whole datasets in pages', async () => {
    const { resources } = await client.listResources();
    const names = resources.map((r) => r.uri).filter((u) => u.startsWith('deshkit://datasets/'));
    expect(names).toHaveLength(11);
    let rows = 0;
    let uri: string | null = 'deshkit://datasets/upazilas';
    while (uri) {
      const [content] = (await client.readResource({ uri })).contents as { text: string }[];
      const body = JSON.parse(content?.text ?? '');
      rows += body.rows.length;
      expect(body.total).toBe(497);
      expect(body.rows[0]).toHaveProperty('name_bn');
      uri = body.next_cursor && `deshkit://datasets/upazilas?cursor=${body.next_cursor}`;
    }
    expect(rows).toBe(497);
    await expect(client.readResource({ uri: 'deshkit://datasets/upazilas?cursor=x' })).rejects.toMatchObject({
      code: -32602,
    });
  });

  it('reads the attribution and what changed', async () => {
    const read = async (uri: string): Promise<string> =>
      ((await client.readResource({ uri })).contents as { text: string }[])[0]?.text ?? '';
    expect(await read('deshkit://attribution')).toContain('Deshkit');
    expect(await read('deshkit://changelog')).toContain(`## ${DATA_VERSION}`);
    for (const uri of [
      'deshkit://datasets/nothing',
      'deshkit://datasets/__proto__',
      'deshkit://datasets/banks?cursor=x',
    ]) {
      await expect(read(uri), uri).rejects.toThrow();
    }
  });

  it('fills in both prompts', async () => {
    const text = async (name: string, args: Record<string, string>): Promise<string> => {
      const { messages } = await client.getPrompt({ name, arguments: args });
      return (messages[0]?.content as { text: string } | undefined)?.text ?? '';
    };
    expect(await text('bd_address_form', { technology: 'React' })).toContain('with React');
    expect(await text('bd_address_form', {})).toContain('Build a form for an address in Bangladesh.');
    const plan = await text('holiday_planner', { year: '2027', kind: 'bank', plan: 'a delivery' });
    expect(plan).toContain('when banks are closed');
    expect(plan).toContain('a delivery');
    expect(await text('holiday_planner', { year: '2027' })).toContain('when government offices are closed');
  });
});

describe('over HTTP', () => {
  const ping = { jsonrpc: '2.0', id: 1, method: 'ping' };
  const post = (app: Hono, body: unknown = ping, headers: Record<string, string> = {}): Promise<Response> =>
    Promise.resolve(
      app.request(ENDPOINT, {
        method: 'POST',
        headers: {
          Host: 'localhost:8787',
          'Content-Type': 'application/json',
          Accept: 'application/json, text/event-stream',
          ...headers,
        },
        body: typeof body === 'string' ? body : JSON.stringify(body),
      }),
    );

  it('says that it is running', async () => {
    const response = await createHttpApp().request('/healthz');
    expect(await response.json()).toEqual({ status: 'ok' });
    expect((await createHttpApp().request('/')).status).toBe(404);
  });

  it('on this computer, refuses other names and other websites', async () => {
    const app = createHttpApp(LOCAL);
    expect((await post(app)).status).toBe(200);
    expect((await post(app, ping, { Host: 'evil.example' })).status).toBe(403);
    expect((await post(app, ping, { Origin: 'https://evil.example' })).status).toBe(403);
    expect((await post(app, ping, { Origin: 'http://localhost:3000' })).status).toBe(200);
  });

  it('asks for the token when there is one', async () => {
    const app = createHttpApp({ token: 'a long secret' });
    const refused = await post(app);
    expect(refused.status).toBe(401);
    expect(refused.headers.get('WWW-Authenticate')).toBe('Bearer');
    expect((await post(app, ping, { Authorization: 'Bearer a long' })).status).toBe(401);
    expect((await post(app, ping, { Authorization: 'Bearer a long secret' })).status).toBe(200);
    expect((await post(app, ping, { Authorization: 'bearer a long secret' })).status).toBe(200);
    expect((await post(app, ping, { Authorization: 'a long secret' })).status).toBe(401);
    expect((await app.request('/healthz')).status).toBe(200);
  });

  it('limits each client by itself, wrong tokens too', async () => {
    const app = createHttpApp({ perMinute: 2, token: 'x', clientOf: (c) => c.req.header('X-Client') ?? '' });
    const from = (client: string): Promise<Response> => post(app, ping, { 'X-Client': client });
    expect([await from('a'), await from('a'), await from('a')].map((r) => r.status)).toEqual([401, 401, 429]);
    expect(Number((await from('a')).headers.get('Retry-After'))).toBeGreaterThan(0);
    expect((await from('b')).status).toBe(401);
  });

  it('refuses bodies that are too large, broken or not JSON', async () => {
    const app = createHttpApp();
    expect((await post(app, { ...ping, params: { x: 'x'.repeat(70_000) } })).status).toBe(413);
    for (const body of ['{', '', '[]', 'null', '{"jsonrpc":"1.0"}']) {
      const response = await post(app, body);
      expect(response.status, body).toBeGreaterThanOrEqual(400);
      expect(response.status, body).toBeLessThan(500);
    }
    expect((await post(app, ping, { 'Content-Type': 'text/plain' })).status).toBe(415);
  });

  it('takes one message at a time, so that nobody gets many answers for one request', async () => {
    const response = await post(createHttpApp(), [ping, { ...ping, id: 2 }]);
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: { code: -32600, message: 'send one message at a time' } });
  });

  it('stops a client that opens many requests and ends none', async () => {
    const waiting: (() => void)[] = [];
    const app = createHttpApp({ maxOpen: 1, whenOver: (_, over) => waiting.push(over) });
    expect([(await post(app)).status, (await post(app)).status]).toEqual([200, 429]);
    waiting[0]?.();
    expect((await post(app)).status).toBe(200);
  });

  it('keeps no session, so there is nothing to open or delete', async () => {
    const app = createHttpApp();
    for (const method of ['GET', 'DELETE']) {
      expect((await app.request(ENDPOINT, { method, headers: { Accept: 'text/event-stream' } })).status).toBe(405);
    }
  });
});
