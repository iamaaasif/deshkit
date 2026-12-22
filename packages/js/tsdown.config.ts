import type { UserConfig } from 'tsdown';
import { jsonText } from '../../tools/json-text.ts';

const shared: UserConfig = {
  platform: 'neutral',
  target: 'es2023',
  plugins: [jsonText],
  fixedExtension: true,
  dts: true,
  deps: { neverBundle: [/^node:/] },
};
const entry = {
  index: 'src/index.ts',
  calendar: 'src/calendar/index.ts',
  geo: 'src/geo/index.ts',
  'geo-full': 'src/geo/full.ts',
  holidays: 'src/holidays/index.ts',
  numbers: 'src/numbers/index.ts',
  phone: 'src/phone/index.ts',
  postal: 'src/postal/index.ts',
  text: 'src/text/index.ts',
  validate: 'src/validate/index.ts',
};

const config: UserConfig | UserConfig[] = [
  { ...shared, entry: { ...entry, bin: 'src/bin.ts' }, format: 'esm' },
  { ...shared, entry, format: 'cjs' },
];

export default config;
