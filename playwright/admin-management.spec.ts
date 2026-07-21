import { expect, test } from '@playwright/test';

import { openAuthedPage } from './helpers/admin';

test.describe('Success Stories Management', () => {
  test('shows management table and filters', async ({ page }) => {
    await openAuthedPage(page, '/success-stories-management');
    await expect(
      page.getByRole('heading', { name: /Success Stories Management/i }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: /Content Type/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Create New Story/i })).toBeVisible();
  });

  test('opens content type multi-select', async ({ page }) => {
    await openAuthedPage(page, '/success-stories-management');
    await page.getByRole('button', { name: /Content Type/i }).click();
    await expect(
      page.getByLabel('Content Type').getByText('Written Story'),
    ).toBeVisible();
    await expect(page.getByLabel('Content Type').getByText('Podcast')).toBeVisible();
  });
});
