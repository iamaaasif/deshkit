import { clientAddress, rateLimit } from '@deshkit/shared';
import { Ajv2020 } from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { createApp, type LogLine } from '../src/app.ts';
import { openApi } from '../src/openapi.ts';
import { routes } from '../src/routes.ts';
import { files } from '../src/static.ts';

const app = createApp({ version: 'test', perMinute: 0 });
const document = openApi(routes, { version: 'test' }) as {
  paths: Record<string, Record<string, { responses: Record<string, { content: Record<string, { schema: object }> }> }>>;
  components: object;
};

const ajv = new Ajv2020({ strict: false, allErrors: true });
addFormats.default(ajv);
ajv.addSchema({ $id: 'doc', ...document });
const checks = new Map<string, ReturnType<typeof ajv.compile>>();

/** Compare an answer with the OpenAPI document. */
function contract(path: string, method: string, status: number, body: unknown): void {
  const type = status === 200 ? 'application/json' : 'application/problem+json';
  const part = (s: string): string => s.replaceAll('~', '~0').replaceAll('/', '~1');
  const ref = `doc#/paths/${part(path)}/${method}/responses/${status}/content/${part(type)}/schema`;
  const check = checks.get(ref) ?? ajv.compile({ $ref: encodeURI(ref).replaceAll('%7B', '{').replaceAll('%7D', '}') });
  checks.set(ref, check);
  expect(check(body), `${path} ${status}: ${ajv.errorsText(check.errors)}`).toBe(true);
}

async function get(address: string): Promise<{ status: number; body: Record<string, never>; headers: Headers }> {
  const response = await app.request(address);
  return { status: response.status, body: (await response.json()) as never, headers: response.headers };
}
const post = (body: unknown, headers: Record<string, string> = {}): Promise<Response> =>
  Promise.resolve(
    app.request('/v1/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
  );

describe('answers follow the OpenAPI document', () => {
  const examples: [address: string, path: string, status: number][] = [
    ['/v1/search?q=ctg', '/v1/search', 200],
    ['/v1/search?q=kustia&level=district&limit=3', '/v1/search', 200],
    [`/v1/search?q=${encodeURIComponent('কুষ্টিয়া')}&within=dv-40`, '/v1/search', 200],
    ['/v1/search?q=qqqqqqq', '/v1/search', 200],
    ['/v1/search', '/v1/search', 400],
    ['/v1/search?q=', '/v1/search', 200],
    ['/v1/search?q=dhaka&level=town', '/v1/search', 400],
    ['/v1/search?q=dhaka&limit=0', '/v1/search', 400],
    ['/v1/search?q=dhaka&limit=ten', '/v1/search', 400],
    ['/v1/search?q=dhaka&limit=', '/v1/search', 400],
    ['/v1/search?q=dhaka&colour=red', '/v1/search', 400],
    ['/v1/search?q=dhaka&q=sylhet', '/v1/search', 400],
    [`/v1/search?q=${'a'.repeat(101)}`, '/v1/search', 400],
    ['/v1/search?q=dhaka&within=ds-9999', '/v1/search', 404],
    ['/v1/nearest?lat=23.81&lon=90.41', '/v1/nearest', 200],
    ['/v1/nearest?lat=23.81&lon=90.41&level=union', '/v1/nearest', 200],
    ['/v1/nearest?lat=0&lon=0', '/v1/nearest', 400],
    ['/v1/nearest?lat=NaN&lon=90', '/v1/nearest', 400],
    ['/v1/nearest?lat=23.8', '/v1/nearest', 400],
    ['/v1/convert/date?gregorian=2026-12-16', '/v1/convert/date', 200],
    ['/v1/convert/date?bangla=1433-9-1', '/v1/convert/date', 200],
    ['/v1/convert/date', '/v1/convert/date', 400],
    ['/v1/convert/date?bangla=1433-9-1&gregorian=2026-12-16', '/v1/convert/date', 400],
    ['/v1/convert/date?gregorian=2026-02-30', '/v1/convert/date', 400],
    ['/v1/format/money?amount=150000', '/v1/format/money', 200],
    ['/v1/format/money?amount=1500.75&style=words&lang=bn', '/v1/format/money', 200],
    ['/v1/format/money?amount=abc', '/v1/format/money', 400],
    ['/v1/words?n=1234567', '/v1/words', 200],
    ['/v1/words?n=1.5', '/v1/words', 400],
    ['/v1/holidays/2026.json?category=bank', '/v1/holidays/{year}.json', 200],
    ['/v1/holidays/2024.json?include_cancelled=true', '/v1/holidays/{year}.json', 200],
    ['/v1/holidays/2026.json?include_cancelled=maybe', '/v1/holidays/{year}.json', 400],
    ['/v1/holidays/1900.json', '/v1/holidays/{year}.json', 404],
    ['/v1/holidays/next.json', '/v1/holidays/{year}.json', 400],
    ['/v1/divisions/ds-2019.json', '/v1/divisions/{id}.json', 404],
    ['/v1/divisions/__proto__.json', '/v1/divisions/{id}.json', 404],
    ['/v1/divisions/%E0%A4%A.json', '/v1/divisions/{id}.json', 404],
    ['/v1/unions/un-30333023.json', '/v1/unions/{id}.json', 200],
    ['/v1/postcodes/9999.json', '/v1/postcodes/{code}.json', 404],
    ['/v1/calendar/600/02.json', '/v1/calendar/{year}/{month}.json', 200],
    ['/v1/calendar/99/02.json', '/v1/calendar/{year}/{month}.json', 400],
    ['/v1/calendar/2026/13.json', '/v1/calendar/{year}/{month}.json', 400],
    ['/v1/search-index/fr.json', '/v1/search-index/{lang}.json', 400],
    ['/v1/population/BD-08.json', '/v1/population/{id}.json', 200],
    ['/v1/population/up-x0001.json', '/v1/population/{id}.json', 200],
    ['/v1/population/un-30333023.json', '/v1/population/{id}.json', 404],
    ['/v1/population/ds-9999.json', '/v1/population/{id}.json', 404],
    ['/v1/universities.json?type=public&district_id=ds-2019', '/v1/universities.json', 200],
    ['/v1/universities.json?type=college', '/v1/universities.json', 400],
    ['/v1/universities.json?district_id=dv-10', '/v1/universities.json', 400],
    ['/v1/railway-stations.json?district_id=ds-3026', '/v1/railway-stations.json', 200],
    ['/v1/railway-stations.json?district_id=ds-9999', '/v1/railway-stations.json', 404],
    ['/v1/airports.json?district_id=ds-3026', '/v1/airports.json', 400],
  ];
  it.each(examples)('%s', async (address, path, status) => {
    const response = await get(address);
    expect(response.status).toBe(status);
    expect(response.headers.get('content-type')).toBe(status === 200 ? 'application/json' : 'application/problem+json');
    contract(path, 'get', status, response.body);
  });

  it('validates a list', async () => {
    const response = await post([
      { kind: 'phone', value: '01700-000000' },
      { kind: 'nid', value: '12' },
      { kind: 'postcode', value: '1000' },
    ]);
    const body = (await response.json()) as { data: unknown[] };
    contract('/v1/validate', 'post', 200, body);
    expect(body.data).toEqual([
      { kind: 'phone', valid: true, normalized: '+8801700000000', reason: null, notes: ['operator_may_differ'] },
      { kind: 'nid', valid: false, normalized: null, reason: 'length', notes: [] },
      { kind: 'postcode', valid: true, normalized: '1000', reason: null, notes: [] },
    ]);
  });

  it('gives the expected answers', async () => {
    const data = async (address: string): Promise<never> => (await get(address)).body.data as never;
    expect(await data('/v1/convert/date?bangla=১৪৩৩-৯-১')).toMatchObject({
      gregorian: '2026-12-16',
      weekday: 'Wednesday',
    });
    expect(await data('/v1/convert/date?gregorian=2026-04-14')).toMatchObject({
      bangla: { year: 1433, month: 1, day: 1 },
    });
    expect(await data('/v1/format/money?amount=150000')).toEqual({ text: '৳1,50,000.00' });
    expect(await data('/v1/nearest?lat=23.81&lon=90.41&level=division')).toMatchObject({
      containing: { place: { id: 'dv-30' } },
    });
    expect(await data('/v1/calendar/2028/02')).toHaveLength(29);
    expect(await data('/v1/population/ds-2019')).toMatchObject({ population: 6212216, census_year: 2022 });
    expect(await data('/v1/population/up-x0001')).toBeNull();
    expect(await data('/v1/universities?type=international')).toHaveLength(2);
    expect(await data('/v1/holidays/2026?region_id=ds-2003&category=general')).not.toHaveLength(0);
  });
});

describe('static files', () => {
  const all = new Map(files());

  it('have the address and content of the server, and follow the document', async () => {
    expect(all.size).toBeGreaterThan(8000);
    const used = new Set<string>();
    let compared = 0;
    for (const [path, content] of all) {
      if (!path.endsWith('.json')) continue;
      const route = routes.find((r) => new RegExp(`^${r.path.replace(/\{\w+\}/g, '[^/]+')}\\.json$`).test(path));
      contract(`${route?.path}.json`, 'get', 200, JSON.parse(content));
      // Every tenth file, and the first of each route.
      if (used.has(route?.path ?? '') && compared++ % 10) continue;
      used.add(route?.path ?? '');
      expect(await (await app.request(path)).text()).toBe(content);
    }
    expect(used.size).toBe(routes.filter((r) => r.every).length);
  });

  it('are listed in the index', () => {
    const { data } = JSON.parse(all.get('/v1/index.json') as string) as { data: { files: { path: string }[] } };
    expect(data.files).toHaveLength(routes.filter((r) => r.every).length);
    expect(all.get('/openapi.yaml')).toContain('/v1/divisions/{id}.json');
    expect(all.get('/openapi.yaml')).not.toContain('/v1/search:');
  });

  it('keep units that no longer exist', () => {
    expect(all.has('/v1/unions/un-30333023.json')).toBe(true);
  });
});

describe('hostile requests', () => {
  it('never cause a server error, whatever the parameters', async () => {
    const paths = routes.filter((r) => r.method === 'get').map((r) => r.path);
    const text = fc.oneof(
      fc.string({ unit: 'binary', maxLength: 60 }),
      fc.constantFrom('1e999', '-0', '٣', '../..', '%', '\0'),
    );
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(...paths),
        text,
        fc.dictionary(
          fc.constantFrom('q', 'lat', 'lon', 'level', 'limit', 'amount', 'n', 'gregorian', 'bangla', 'x'),
          text,
        ),
        async (path, value, query) => {
          const segment = encodeURIComponent(value.toWellFormed()) || '-';
          const address = path.replace(/\{\w+\}/g, segment);
          const search = new URLSearchParams(
            Object.entries(query).map(([k, v]): [string, string] => [k, v.toWellFormed()]),
          );
          const response = await app.request(`${address}?${search}`);
          expect([200, 400, 404]).toContain(response.status);
        },
      ),
      { numRuns: 1500 },
    );
  });

  it('never cause a server error, whatever the body', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.oneof(fc.json(), fc.string(), fc.constant('[{"kind":"__proto__","value":"1"}]')),
        async (body) => {
          expect([200, 400]).toContain((await post(body)).status);
        },
      ),
      { numRuns: 500 },
    );
  });

  it('are refused by size, count and type', async () => {
    const item = { kind: 'nid', value: '1' };
    expect((await post(Array(1000).fill(item))).status).toBe(200);
    expect((await post(Array(1001).fill(item))).status).toBe(400);
    expect((await post([{ kind: 'nid', value: '1'.repeat(201) }])).status).toBe(400);
    expect((await post(`"${'x'.repeat(600_000)}"`)).status).toBe(413);
    expect((await post([item], { 'Content-Type': 'text/plain' })).status).toBe(400);
  });

  it('are refused at addresses that take none', async () => {
    const refused = [
      await app.request('/v1/search?q=dhaka', { method: 'POST' }),
      await app.request('/v1/divisions.json', { method: 'DELETE' }),
      await app.request('/v1/validate'),
    ];
    expect(refused.map((r) => [r.status, r.headers.get('allow')])).toEqual([
      [405, 'GET, HEAD'],
      [405, 'GET, HEAD'],
      [405, 'POST'],
    ]);
  });

  it('do not leave what they submitted in the log or in errors', async () => {
    const lines: LogLine[] = [];
    const logged = createApp({ version: 'test', perMinute: 0, log: (line) => lines.push(line) });
    const secret = '01799999999';
    await logged.request(`/v1/search?q=${secret}`);
    await logged.request(`/v1/divisions/${secret}`);
    await logged.request(`/${secret}`);
    await logged.request('/v1/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify([{ kind: 'phone', value: secret }]),
    });
    expect(lines.map(({ route, status }) => [route, status])).toEqual([
      ['/v1/search', 200],
      ['/v1/divisions/{id}', 404],
      ['(none)', 404],
      ['/v1/validate', 200],
    ]);
    expect(JSON.stringify(lines)).not.toContain(secret);
    expect(Object.keys(lines[0] as LogLine)).toEqual(['method', 'route', 'status', 'ms']);
    const refused = await post([
      { kind: 'phone', value: secret },
      { kind: 'car', value: secret },
    ]);
    expect(await refused.text()).not.toContain(secret);
  });
});

describe('headers', () => {
  it('protect the reader and allow every website to read', async () => {
    const { headers } = await get('/v1/divisions.json');
    expect(Object.fromEntries(headers)).toMatchObject({
      'access-control-allow-origin': '*',
      'cache-control': 'public, max-age=86400',
      'content-security-policy': "default-src 'none'; frame-ancestors 'none'",
      'strict-transport-security': 'max-age=31536000',
      'x-content-type-options': 'nosniff',
      'x-frame-options': 'SAMEORIGIN',
      'referrer-policy': 'no-referrer',
    });
    expect(headers.has('x-powered-by')).toBe(false);
    expect(headers.has('vary')).toBe(false);
  });

  it('let a client keep its copy', async () => {
    const first = await app.request('/v1/districts.json');
    const etag = first.headers.get('etag') as string;
    const again = await app.request('/v1/districts.json', { headers: { 'If-None-Match': `W/${etag}` } });
    expect([again.status, await again.text()]).toEqual([304, '']);
    expect(again.headers.get('cache-control')).toBe('public, max-age=86400');
    expect((await app.request('/v1/divisions/zz.json')).headers.get('etag')).toBeNull();
    // Every address has the same tag, so a wrong address must be found out first.
    for (const [address, status] of [
      ['/v1/divisions/zz.json', 404],
      ['/v1/search?nonsense=1', 400],
    ] as const) {
      expect((await app.request(address, { headers: { 'If-None-Match': etag } })).status).toBe(status);
    }
  });

  it('let only chosen websites send', async () => {
    const chosen = createApp({ version: 'test', postOrigins: ['https://shop.example'] });
    const ask = async (origin: string): Promise<string | null> => {
      const headers = { Origin: origin, 'Access-Control-Request-Method': 'POST' };
      const response = await chosen.request('/v1/validate', { method: 'OPTIONS', headers });
      return response.headers.get('access-control-allow-origin');
    };
    expect(await ask('https://shop.example')).toBe('https://shop.example');
    expect(await ask('https://other.example')).toBeNull();
  });
});

describe('rate limit', () => {
  it('lets a burst through, then refills', () => {
    let time = 0;
    const limit = rateLimit(60, () => time);
    expect(Array.from({ length: 60 }, () => limit.take('a'))).toEqual(Array(60).fill(0));
    expect(limit.take('a')).toBe(1);
    expect(limit.take('b')).toBe(0);
    time = 1000;
    expect(limit.take('a')).toBe(0);
    expect(limit.take('a')).toBe(1);
  });

  it('forgets old clients instead of filling the memory', () => {
    const limit = rateLimit(1, () => 0);
    limit.take('first');
    expect(limit.take('first')).toBeGreaterThan(0);
    for (let i = 0; i < 20_000; i++) limit.take(`c${i}`);
    expect(limit.take('first')).toBe(0);
  });

  it('answers 429 and leaves the health check alone', async () => {
    const limited = createApp({ version: 'test', perMinute: 2 });
    const statuses = [];
    for (let i = 0; i < 3; i++) statuses.push((await limited.request('/v1/meta')).status);
    expect(statuses).toEqual([200, 200, 429]);
    const refused = await limited.request('/v1/search?q=dhaka');
    expect(Number(refused.headers.get('retry-after'))).toBeGreaterThan(0);
    contract('/v1/search', 'get', 429, await refused.json());
    expect((await limited.request('/healthz')).status).toBe(200);
  });

  it('stops a client that asks and does not read', async () => {
    const waiting: (() => void)[] = [];
    const busy = createApp({ version: 'test', perMinute: 0, maxOpen: 2, whenOver: (_, over) => waiting.push(over) });
    const ask = async (): Promise<number> => (await busy.request('/v1/meta')).status;
    expect([await ask(), await ask(), await ask()]).toEqual([200, 200, 429]);
    const [first] = waiting;
    first?.();
    first?.(); // told twice, counted once
    expect([await ask(), await ask()]).toEqual([200, 429]);
  });

  it.each([
    ['203.0.113.7', undefined, 0, '203.0.113.7'],
    ['10.0.0.1', '1.2.3.4:5001', 1, '1.2.3.4'],
    ['10.0.0.1', '[2001:db8:1:2::9]:443', 1, '2001:db8:1:2'],
    ['::ffff:203.0.113.7', undefined, 0, '203.0.113.7'],
    ['10.0.0.1', '198.51.100.9', 0, '10.0.0.1'],
    ['10.0.0.1', '1.1.1.1, 198.51.100.9', 1, '198.51.100.9'],
    ['10.0.0.1', '1.1.1.1, 198.51.100.9, 10.0.0.2', 2, '198.51.100.9'],
    ['10.0.0.1', undefined, 1, '10.0.0.1'],
    ['2001:db8:0:12:aaaa::1', undefined, 0, '2001:db8:0:12'],
    ['2001:db8::1', undefined, 0, '2001:db8:0:0'],
    ['::1', undefined, 0, '0:0:0:0'],
    [undefined, undefined, 0, 'unknown'],
  ])('counts %s with %s behind %i proxies as %s', (socket, forwarded, proxies, client) => {
    expect(clientAddress(socket, forwarded, proxies)).toBe(client);
  });
});
