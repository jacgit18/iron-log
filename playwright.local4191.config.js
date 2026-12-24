import { defineConfig, devices } from '@playwright/test';

// End-to-end tests run against the production build served by `vite preview`.
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // CI only: the default is half the cores (2 on the runner). An experiment from the 2026-12-01 CI audit; drop the line if shards get flaky or no faster.
  workers: process.env.CI ? 3 : undefined,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://127.0.0.1:4191',
    serviceWorkers: 'block',
    timezoneId: 'America/New_York',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } }],
  webServer: {
    command: 'npm run build && npm run preview -- --host 127.0.0.1 --port 4191 --strictPort --bypass-lock',
    url: 'http://127.0.0.1:4191',
    // A server left on this port by an earlier run would be tested instead of the code just built, so `npm run check` (and the pre-push hook) set
    // FRESH_SERVER=1 and a leftover server makes the run fail instead of passing on old code.
    reuseExistingServer: !process.env.CI && !process.env.FRESH_SERVER,
    timeout: 120_000,
  },
});
