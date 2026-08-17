import { expect, type Page } from '@playwright/test';

import { mockExternalApis, seedAuthCookie } from './mock-api';
import { APP_BASE_PATH, appPath } from './paths';

export async function openAuthedPage(page: Page, path: string) {
  await mockExternalApis(page);
  await seedAuthCookie(page);
  const target = path.startsWith(APP_BASE_PATH) ? path : appPath(path);
  await page.goto(target, { waitUntil: 'domcontentloaded' });
  // Layout races profile fetch with an 8s timeout, then clears the loading shell.
  await expect(page.locator('[role="status"]', { hasText: 'Loading' })).toHaveCount(
    0,
    { timeout: 15_000 },
  );
}
