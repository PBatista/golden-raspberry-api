import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    projects: [
      { extends: true, test: { name: 'kysely', env: { DB_CLIENT: 'kysely' } } },
      { extends: true, test: { name: 'sql', env: { DB_CLIENT: 'sql' } } },
    ],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/main.ts'],
      reporter: ['text', 'html', 'lcov', 'cobertura', 'json-summary'],
      thresholds: { lines: 90, functions: 90, branches: 90, statements: 90 },
    },
  },
});
