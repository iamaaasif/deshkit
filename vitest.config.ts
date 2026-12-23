import { fileURLToPath } from 'node:url';
import type { ViteUserConfig } from 'vitest/config';

const source = (path: string): string => fileURLToPath(new URL(path, import.meta.url));

const config: ViteUserConfig = {
  // Packages use each other's source here, so that tests need no build first. tsconfig.json has the same names.
  resolve: {
    alias: [
      { find: /^deshkit$/, replacement: source('packages/js/src/index.ts') },
      { find: /^deshkit\/geo$/, replacement: source('packages/js/src/geo/index.ts') },
      { find: /^@deshkit\/shared$/, replacement: source('packages/shared/src/index.ts') },
      { find: /^@deshkit\/boundaries$/, replacement: source('packages/boundaries/src/index.ts') },
    ],
  },
  test: {
    include: ['packages/*/test/**/*.test.ts', 'api/*/test/**/*.test.ts', 'examples/**/*.test.tsx'],
    maxWorkers: 3,
    // Some tests go through thousands of files or requests, which takes longer on a busy machine.
    testTimeout: 60_000,
    coverage: {
      provider: 'v8',
      include: ['packages/*/src/**/*.ts', 'api/*/src/**/*.ts'],
      // These start a server or a program. tools/docker-test.sh and tools/package-test.sh run them.
      exclude: ['**/bin.ts', 'api/server/src/main.ts'],
      thresholds: {
        'packages/{js,boundaries}/src/**': { lines: 95, branches: 90 },
        '{packages/{shared,mcp},api/server}/src/**': { lines: 85, branches: 80 },
      },
    },
  },
};

export default config;
