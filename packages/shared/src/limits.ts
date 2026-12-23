/** A limit on requests for each client: a bucket that refills at a steady rate. */
export interface RateLimit {
  /** Seconds to wait, or 0 when the request may go on. */
  take: (client: string) => number;
}

/** Many addresses at once must not fill the memory, so the clients seen longest ago are forgotten. */
const MOST_CLIENTS = 20_000;

export function rateLimit(perMinute: number, now: () => number = Date.now): RateLimit {
  const buckets = new Map<string, { left: number; at: number }>();
  const perMs = perMinute / 60_000;
  return {
    take(client) {
      const time = now();
      const old = buckets.get(client);
      const left = Math.min(perMinute, old ? old.left + (time - old.at) * perMs : perMinute);
      buckets.delete(client);
      if (buckets.size >= MOST_CLIENTS) buckets.delete(buckets.keys().next().value as string);
      const allowed = left >= 1;
      buckets.set(client, { left: allowed ? left - 1 : left, at: time });
      return allowed ? 0 : Math.max(1, Math.ceil((1 - left) / perMs / 1000));
    },
  };
}

/** A limit on answers that a client has asked for and not yet read. Unread answers stay in memory. */
export interface OpenLimit {
  /** Count one more. Gives the function to call when it is over, or null when there are too many. */
  start: (client: string) => (() => void) | null;
}

export function openLimit(most: number): OpenLimit {
  const open = new Map<string, number>();
  return {
    start(client) {
      const now = open.get(client) ?? 0;
      if (now >= most) return null;
      open.set(client, now + 1);
      let over = false;
      return () => {
        if (over) return;
        over = true;
        const left = (open.get(client) ?? 1) - 1;
        if (left > 0) open.set(client, left);
        else open.delete(client);
      };
    },
  };
}

/** The names in a list such as `a.example, b.example`. */
export const listed = (text: string | undefined): string[] =>
  (text ?? '')
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean);

/**
 * The address to count requests by. Behind proxies the socket is the proxy's, so the address comes from
 * X-Forwarded-For: the entry that the outermost of `proxies` trusted proxies added. Entries before it are the
 * client's own claim.
 */
export function clientAddress(socket: string | undefined, forwarded: string | undefined, proxies: number): string {
  const entries = forwarded?.split(',').map((e) => e.trim()) ?? [];
  const address = (proxies > 0 ? entries.at(-proxies) : undefined) ?? socket ?? 'unknown';
  const plain = address
    .replace(/^\[(.*)\](?::\d+)?$/, '$1') // some proxies add the port, which changes with every connection
    .replace(/^([0-9.]+):\d+$/, '$1')
    .replace(/^::ffff:(?=[0-9.]+$)/i, '')
    .slice(0, 45);
  // One IPv6 customer has at least a /64, so its addresses count as one client.
  return plain.includes(':') ? first64(plain) : plain;
}

function first64(address: string): string {
  const [head = '', tail] = address.split('::');
  const before = head ? head.split(':') : [];
  const after = tail ? tail.split(':') : [];
  const missing = tail === undefined ? 0 : Math.max(0, 8 - before.length - after.length);
  const groups = [...before, ...Array<string>(missing).fill('0'), ...after];
  return groups
    .slice(0, 4)
    .map((g) => g.toLowerCase().replace(/^0+(?=.)/, ''))
    .join(':');
}
