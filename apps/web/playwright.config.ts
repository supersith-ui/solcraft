import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests run against a real Supabase (local stack by default).
 * Start it with `pnpm db:start` and set apps/web/.env.local before running.
 * PLAYWRIGHT_CHROMIUM_PATH lets CI or sandboxes point at a preinstalled browser.
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 90_000,
  fullyParallel: false,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:3100',
    trace: 'off',
    launchOptions: process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {},
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } }],
  webServer: {
    command: 'pnpm exec next start -p 3100',
    url: 'http://localhost:3100/design',
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
