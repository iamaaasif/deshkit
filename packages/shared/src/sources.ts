import stored from './data/sources.json' with { type: 'json' };

export interface Source {
  name: string;
  url: string;
  licence: string;
  used_for: string;
  /** The day we last compared our data with it. */
  checked_at: string;
}

const file = (typeof stored === 'function' ? stored() : stored) as { sources: Source[]; changes: string };

export const sources: Source[] = file.sources;
/** What changed in the data, by version, as Markdown. */
export const changes: string = file.changes;
