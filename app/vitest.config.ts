import { defineConfig } from 'vitest/config';

export default defineConfig({
  define: { __BUILD_DATE__: '"test"', __BUILD_COMMIT__: '"test"' },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.{ts,tsx}'],
    testTimeout: 60_000,
  },
});
