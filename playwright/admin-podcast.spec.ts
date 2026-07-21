import { expect, test } from '@playwright/test';

import { openAuthedPage } from './helpers/admin';

test.describe('Upload podcast', () => {
  test('loads podcast upload form', async ({ page }) => {
    await openAuthedPage(page, '/upload-podcast');
    await expect(page.locator('#main-content')).toBeVisible();
    await expect(
      page.getByRole('heading', { name: /podcast/i }).first(),
    ).toBeVisible();
  });
});
