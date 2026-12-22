import type { UserConfig } from 'tsdown';
import { jsonText } from '../../tools/json-text.ts';

const config: UserConfig | UserConfig[] = {
  entry: 'src/index.ts',
  format: ['esm', 'cjs'],
  platform: 'neutral',
  target: 'es2023',
  plugins: [jsonText],
  fixedExtension: true,
  dts: true,
};

export default config;
