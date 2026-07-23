import { expect, test } from '@playwright/test';

import { mockExternalApis } from './helpers/mock-api';

test.describe('Detail pages', () => {
  test.beforeEach(async ({ page }) => {
    await mockExternalApis(page);
  });

  test('story detail route renders main content', async ({ page }) => {
    await page.goto('/success-stories/stories/creating-impact');
    await expect(
      page.getByRole('heading', {
        name: /Creating Impact Through Community Service/i,
      }),
    ).toBeVisible();
    await expect(page.getByRole('article')).toBeVisible();
  });

  test('podcast detail route renders main content', async ({ page }) => {
    await page.goto('/success-stories/podcasts/my-journey');
    await expect(page.locator('#main-content').first()).toBeVisible();
  });
});
