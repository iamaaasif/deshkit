import type { UserConfig } from 'tsdown';
import { jsonText } from '../../tools/json-text.ts';

/** One file with everything in it, so that the Docker image needs no node_modules. */
const config: UserConfig = {
  entry: 'src/main.ts',
  format: 'esm',
  platform: 'node',
  target: 'node22',
  plugins: [jsonText],
  deps: { alwaysBundle: [/.*/] },
  dts: false,
  minify: true,
};

export default config;
