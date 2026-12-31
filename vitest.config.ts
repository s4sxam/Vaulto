import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    exclude: ['node_modules', 'dist', 'tests/firestore.rules.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary'],
      include: ['src/domain/**/*.ts', 'src/utils/firestoreSanitizers.ts', 'src/utils/export.ts'],
      exclude: ['**/*.test.ts'],
    },
  },
});
