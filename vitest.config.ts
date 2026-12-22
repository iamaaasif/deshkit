import { fileURLToPath } from 'node:url';
import type { ViteUserConfig } from 'vitest/config';

const source = (path: string): string => fileURLToPath(new URL(path, import.meta.url));

const config: ViteUserConfig = {
  // Packages use each other's source here, so that tests need no build first. tsconfig.json has the same names.
  resolve: {
    alias: [
      { find: /^deshkit$/, replacement: source('packages/js/src/index.ts') },
      { find: /^@deshkit\/shared$/, replacement: source('packages/shared/src/index.ts') },
      { find: /^@deshkit\/boundaries$/, replacement: source('packages/boundaries/src/index.ts') },
    ],
  },
  test: {
    include: ['packages/*/test/**/*.test.ts', 'api/*/test/**/*.test.ts'],
    maxWorkers: 3,
    coverage: {
      provider: 'v8',
      include: ['packages/*/src/**/*.ts', 'api/*/src/**/*.ts'],
      exclude: ['**/bin.ts'],
      thresholds: { lines: 95, branches: 90 },
    },
  },
};

export default config;
