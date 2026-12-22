import data from './data/banks.json' with { type: 'json' };
import { oneOf } from './options.ts';
import { lazy, readTable } from './table.ts';

export type BankType = 'state' | 'specialised' | 'private' | 'islamic' | 'foreign' | 'digital';

export interface Bank {
  id: string;
  nameEn: string;
  nameBn: string;
  shortName: string;
  type: BankType;
  website: string | null;
  status: 'active' | 'merging' | 'not_operating';
  note: string | null;
}

const all = /* @__PURE__ */ lazy(() => readTable<Bank>(data));

/** The scheduled banks on Bangladesh Bank's list. */
export function banks(options: { type?: BankType | null } = {}): Bank[] {
  const { type = null } = options;
  if (type !== null) oneOf('type', type, ['state', 'specialised', 'private', 'islamic', 'foreign', 'digital']);
  return all().filter((b) => type === null || b.type === type);
}
