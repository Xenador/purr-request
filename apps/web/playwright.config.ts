import { defineConfig, devices } from '@playwright/test';

/**
 * E2E against a running stack (dev or preview): `pnpm dev` at the root, then
 * `pnpm --filter @purr/web e2e`. Set E2E_BASE_URL to target a preview deploy.
 * Requires the seeded users (pnpm seed:users) with the .env.example passwords.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:5173',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
});
