import { clientAddress } from '@deshkit/shared';
import { serve } from '@hono/node-server';
import { getConnInfo } from '@hono/node-server/conninfo';
import manifest from '../package.json' with { type: 'json' };
import { createApp } from './app.ts';

/** A whole number from the environment. A wrong one stops the start, so that a typo cannot turn a limit off. */
function setting(name: string, otherwise: number, max: number): number {
  const text = process.env[name];
  if (!text) return otherwise;
  const value = /^[0-9]{1,9}$/.test(text) ? Number(text) : Number.NaN;
  if (!(value <= max)) {
    console.error(`${name} must be a whole number from 0 to ${max}`);
    process.exit(2);
  }
  return value;
}

const proxies = setting('TRUSTED_PROXIES', 0, 10);
const app = createApp({
  version: (manifest as { version: string }).version,
  perMinute: setting('RATE_LIMIT', 300, 1_000_000),
  maxBody: setting('MAX_BODY', 512 * 1024, 10 * 1024 * 1024),
  postOrigins: (process.env.POST_ORIGINS ?? '').split(',').filter(Boolean),
  clientOf: (c) => clientAddress(getConnInfo(c).remote.address, c.req.header('X-Forwarded-For'), proxies),
  log: process.env.LOG === 'off' ? undefined : (line) => console.log(JSON.stringify(line)),
});

// The data is parsed and indexed on first use. Do that now, so that the first visitor doesn't wait for it.
const warmUp = createApp({ version: 'warm-up', perMinute: 0 });
for (const path of ['/v1/search?q=dhaka', '/v1/nearest?lat=23.8&lon=90.4', '/v1/postcodes', '/v1/holidays/2026']) {
  await warmUp.request(path);
}

const server = serve(
  {
    fetch: app.fetch,
    port: setting('PORT', 8080, 65_535),
    hostname: process.env.HOST ?? '0.0.0.0',
    serverOptions: { requestTimeout: 15_000, headersTimeout: 10_000, keepAliveTimeout: 10_000, maxHeaderSize: 8_192 },
  },
  ({ port }) => console.log(JSON.stringify({ listening: port })),
);

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 5_000).unref();
  });
}
