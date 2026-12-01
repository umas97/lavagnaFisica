import { defineConfig } from 'vitest/config';

// Measurements of SPEC §17 (npm run misure): timing needs a quiet machine, so they are not part
// of `npm test`. One file at a time, no parallelism.
export default defineConfig({
  test: {
    include: ['tests/bench/**/*.test.ts'],
    environment: 'node',
    fileParallelism: false,
  },
});
