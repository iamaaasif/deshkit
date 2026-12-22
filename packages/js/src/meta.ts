import data from './data/meta.json' with { type: 'json' };

const meta = data as { data_version: string; data_license: string; attribution: string };

/** Version of the data, as year.month.patch. */
export const DATA_VERSION: string = meta.data_version;
export const DATA_LICENSE: string = meta.data_license;

/** The text to show when you pass the data on, as its sources' licences ask. */
export function attribution(): string {
  return meta.attribution;
}
