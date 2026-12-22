import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['packages/js/test/**/*.test.ts', 'packages/mcp/test/**/*.test.ts', 'api/**/test/**/*.test.ts'],
    maxWorkers: 3,
    coverage: { provider: 'v8', include: ['packages/js/src/**/*.ts'], exclude: ['**/data/generated/**', '**/index.ts'] },
  },
});
