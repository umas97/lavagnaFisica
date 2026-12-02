import { defineConfig, devices } from '@playwright/test';

// End-to-end tests on the built app (npm run e2e builds first, then serves dist/ with vite preview,
// which also applies the headers of public/_headers, CSP included).
const port = 4317;

export default defineConfig({
  testDir: 'tests/e2e',
  // Measurements (SPEC §17) need a quiet machine: only `npm run misure` runs them, alone
  testIgnore: process.env.MISURE ? [] : ['**/prestazioni*.spec.ts'],
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? 'github' : 'list',
  // Service Worker blocked by default: each test starts clean. Only the PWA tests enable it.
  use: { baseURL: `http://localhost:${port}`, serviceWorkers: 'block' },
  webServer: {
    command: `npx vite preview --port ${port} --strictPort`,
    url: `http://localhost:${port}`,
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
});
