import { defineConfig } from 'vitest/config';

// Unit tests run in Node: the physics (src/fisica/) never needs a browser.
export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
  },
});
