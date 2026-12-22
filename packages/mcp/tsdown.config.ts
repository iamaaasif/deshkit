import type { UserConfig } from 'tsdown';
import { jsonText } from '../../tools/json-text.ts';

const config: UserConfig = {
  entry: { index: 'src/index.ts', bin: 'src/bin.ts' },
  format: 'esm',
  platform: 'node',
  target: 'node22',
  plugins: [jsonText],
  // The shared package is private, so it goes inside. Everything else is a normal dependency.
  deps: { alwaysBundle: ['@deshkit/shared'] },
  fixedExtension: true,
  dts: true,
};

export default config;
