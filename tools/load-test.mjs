// Send requests at a steady rate and report how long answers take: node tools/load-test.mjs URL [per second] [seconds]
// Node.js makes code fast only after it has run a while, so the first 3 seconds are reported apart from the rest.
// The clock starts when a request should have been sent, so a server that falls behind is not measured as fast.
import { Agent, get } from 'node:http';

const [, , base = 'http://127.0.0.1:8080', rate = '200', seconds = '20'] = process.argv;
const words = ['dhaka', 'ctg', 'kustia', 'সাভার', 'comila', 'gazipur sadar', 'মিরপুর', 'cox bazar', 'sylet', 'barisal'];
const paths = [
  ...words.map((w) => `/v1/search?q=${encodeURIComponent(w)}`),
  '/v1/nearest?lat=23.81&lon=90.41',
  '/v1/nearest?lat=22.35&lon=91.80',
  '/v1/convert/date?gregorian=2026-12-16',
  '/v1/holidays/2026.json',
  '/v1/upazilas/up-20190040/unions.json',
  '/v1/postcodes/1207.json',
  '/v1/calendar/2026/12.json',
  '/v1/words?n=1234567',
  '/v1/format/money?amount=1234567.5',
  '/v1/upazilas.json',
];
const agent = new Agent({ keepAlive: true, maxSockets: 100 });
const total = Number(rate) * Number(seconds);
const WARM = 3000;
const early = [];
const times = [];
let failed = 0;
const start = performance.now();
await Promise.all(
  Array.from({ length: total }, async (_, i) => {
    const due = start + (i * 1000) / Number(rate);
    await new Promise((resolve) => setTimeout(resolve, Math.max(0, due - performance.now())));
    await new Promise((resolve) => {
      get(base + paths[i % paths.length], { agent }, (response) => {
        if (response.statusCode !== 200) failed++;
        response.resume().on('end', () => {
          (due - start < WARM ? early : times).push(performance.now() - due);
          resolve();
        });
      }).on('error', () => {
        failed++;
        resolve();
      });
    });
  }),
);
agent.destroy();
const report = (name, list) => {
  list.sort((a, b) => a - b);
  const at = (share) => Math.round(list[Math.min(list.length - 1, Math.floor(list.length * share))] * 10) / 10;
  console.log(`${name}: ${list.length} answers; ms: half ${at(0.5)}, 95% ${at(0.95)}, 99% ${at(0.99)}, worst ${at(1)}`);
  return at(0.95);
};
report('first 3 seconds', early);
const p95 = report('after that', times);
console.log(`${total} requests, ${failed} failed; limit for 95%: 50 ms`);
process.exitCode = failed || p95 > 50 ? 1 : 0;
