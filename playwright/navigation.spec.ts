import { expect, test } from '@playwright/test';

import { openAuthedPage } from './helpers/admin';
import { mockExternalApis, seedAuthCookie } from './helpers/mock-api';

test.describe('Navigation', () => {
  test('supports deep link refresh on management', async ({ page }) => {
    await openAuthedPage(page, '/my-stories');
    await mockExternalApis(page);
    await seedAuthCookie(page);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('[role="status"]', { hasText: 'Loading' })).toHaveCount(
      0,
      { timeout: 15_000 },
    );
    await expect(
      page.getByRole('heading', { name: /My Stories/i }),
    ).toBeVisible();
  });
});
