import { DeshkitError } from './errors.ts';
import { text } from './options.ts';
import { nameKey, searchKey } from './text/index.ts';

/**
 * How a name matched: `exact` its official name, `alias` another known name, `prefix` the start of a name or of a word
 * in it, or `fuzzy` a name that sounds or is spelled almost the same. Fuzzy matches are given only when no name is
 * exactly the query.
 */
export type MatchKind = 'exact' | 'alias' | 'prefix' | 'fuzzy';

interface Keys {
  exact: string;
  loose: string;
}
interface Name extends Keys {
  text: string;
  official: boolean;
  /** Keys that start at the second word, the third, and so on. */
  tails: string[];
  /** Which letters `exact` and `loose` have. */
  exactLetters: number;
  letters: number;
}
export interface NameKeys<T> {
  item: T;
  names: Name[];
}
export interface Match<T> {
  item: T;
  match: MatchKind;
  name: string;
}

const MAX_QUERY = 100;
const KINDS: MatchKind[] = ['exact', 'alias', 'prefix', 'prefix'];

export function queryKeys(query: string): Keys {
  if ([...text('query', query)].length > MAX_QUERY) {
    throw new DeshkitError('invalid_argument', `query must be at most ${MAX_QUERY} characters`);
  }
  return { exact: nameKey(query), loose: searchKey(query) };
}

export function nameKeys<T>(item: T, official: string[], others: string[] = []): NameKeys<T> {
  const make = (isOfficial: boolean) => (name: string) => {
    const words = name.split(/[ (-]+/);
    const tails = words.slice(1).map((_, i) => nameKey(words.slice(i + 1).join('')));
    const [exact, loose] = [nameKey(name), searchKey(name)];
    const own = { exactLetters: letters(exact), letters: letters(loose) };
    return { text: name, official: isOfficial, exact, loose, tails, ...own };
  };
  return { item, names: [...official.map(make(true)), ...others.map(make(false))] };
}

/** The letters of a key as 32 bits. Letters that share a bit only make the check below less strict. */
function letters(key: string): number {
  let bits = 0;
  for (let i = 0; i < key.length; i++) bits |= 1 << (key.charCodeAt(i) & 31);
  return bits;
}

function countBits(bits: number): number {
  let n = bits - ((bits >>> 1) & 0x55555555);
  n = (n & 0x33333333) + ((n >>> 2) & 0x33333333);
  return (((n + (n >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
}

/** Edits needed to turn one text into the other, or `max + 1` when it is more than `max`. */
function editDistance(a: string, b: string, max: number): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    let least = i;
    for (let j = 1; j <= b.length; j++) {
      const change = (row[j - 1] as number) + (a[i - 1] === b[j - 1] ? 0 : 1);
      const edits = Math.min(change, (row[j] as number) + 1, (next[j - 1] as number) + 1);
      next.push(edits);
      if (edits < least) least = edits;
    }
    if (least > max) return max + 1;
    row = next;
  }
  return row[b.length] as number;
}

/** The best kind of match among the names: 0 official, 1 another name, 2 start of a name, 3 start of a word. */
function closestStart(names: Name[], query: string, has: number): { tier: number; name: string } | undefined {
  let best: { tier: number; name: string } | undefined;
  for (const n of names) {
    // A name without one of the query's letters cannot start with it. Most names stop here.
    if (has & ~n.exactLetters) continue;
    let tier: number;
    if (n.exact.startsWith(query)) tier = n.exact.length !== query.length ? 2 : n.official ? 0 : 1;
    else if (n.tails.some((t) => t.startsWith(query))) tier = 3;
    else continue;
    if (!best || tier < best.tier) best = { tier, name: n.text };
  }
  return best;
}

function closestSpelling(
  names: Name[],
  query: string,
  has: number,
  max: number,
): { edits: number; name: string } | undefined {
  let best: { edits: number; name: string } | undefined;
  for (const n of names) {
    // Each letter that only one of the two has costs an edit, so most names can be left out without comparing them.
    if (Math.abs(n.loose.length - query.length) > max) continue;
    if (countBits(has & ~n.letters) > max || countBits(n.letters & ~has) > max) continue;
    const edits = editDistance(query, n.loose, max);
    if (edits <= max && (!best || edits < best.edits)) best = { edits, name: n.text };
  }
  return best;
}

const allowedEdits = (length: number): number => (length < 4 ? 0 : length < 8 ? 1 : 2);

/** Best matches first: by kind, then by number of edits, then by `rank`, then by id. */
export function matchNames<T extends { id: string }>(
  entries: NameKeys<T>[],
  query: Keys,
  limit: number,
  rank: (item: T) => number = () => 0,
): Match<T>[] {
  if (!query.exact) return [];
  const found: (Match<T> & { tier: number; edits: number })[] = [];
  const rest: NameKeys<T>[] = [];
  const has = letters(query.exact);
  for (const entry of entries) {
    const hit = closestStart(entry.names, query.exact, has);
    if (hit)
      found.push({ item: entry.item, match: KINDS[hit.tier] as MatchKind, name: hit.name, tier: hit.tier, edits: 0 });
    else rest.push(entry);
  }
  if (query.loose && found.length < limit && found.every((f) => f.tier > 1)) {
    const max = allowedEdits(query.loose.length);
    const loose = letters(query.loose);
    for (const { item, names } of rest) {
      const best = closestSpelling(names, query.loose, loose, max);
      if (best) found.push({ item, match: 'fuzzy', name: best.name, tier: 4, edits: best.edits });
    }
  }
  return found
    .sort(
      (a, b) => a.tier - b.tier || a.edits - b.edits || rank(a.item) - rank(b.item) || (a.item.id < b.item.id ? -1 : 1),
    )
    .slice(0, limit)
    .map(({ item, match, name }) => ({ item, match, name }));
}
