import { defineConfig, devices } from '@playwright/test';

const PORT = 3005;
const APP_BASE_PATH = (
  process.env.NEXT_PUBLIC_BASE_PATH ?? '/success-stories'
).replace(/\/$/, '');
const origin = `http://127.0.0.1:${PORT}`;
const appUrl = `${origin}${APP_BASE_PATH}`;

export default defineConfig({
  testDir: './playwright',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: origin,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'mobile',
      use: {
        ...devices['Pixel 5'],
        browserName: 'chromium',
      },
    },
  ],
  webServer: {
    command: `npm run start -- -p ${PORT}`,
    url: appUrl,
    // Always use the production server on a dedicated port (avoid colliding with `next dev` on :3000).
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
