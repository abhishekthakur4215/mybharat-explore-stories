import { expect, test } from '@playwright/test';

import { openAuthedPage } from './helpers/admin';

test.describe('My Stories', () => {
  test('shows management table and filters', async ({ page }) => {
    await openAuthedPage(page, '/my-stories');
    await expect(
      page.getByRole('heading', { name: /My Stories/i }),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: /Written Story|Content Type/i }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: /Create New Story/i })).toBeVisible();
  });

  test('opens content type multi-select', async ({ page }) => {
    await openAuthedPage(page, '/my-stories');
    await page.getByRole('button', { name: /Written Story|Content Type/i }).click();
    await expect(
      page.getByLabel('Content Type').getByText('Written Story'),
    ).toBeVisible();
    await expect(page.getByLabel('Content Type').getByText('Podcast')).toBeVisible();
  });
});
