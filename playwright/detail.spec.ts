import { expect, test } from '@playwright/test';

import { encodeBlogIdParam } from '../../src/lib/id-crypto';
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

  test('encoded story detail URL hides raw numeric id in the path', async ({
    page,
  }) => {
    const token = encodeBlogIdParam(101);
    await page.goto(`/success-stories/stories/${token}`);
    await expect(page).toHaveURL(new RegExp(`/stories/${token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`));
    expect(page.url()).not.toMatch(/\/stories\/101(?:\/|$|\?)/);
  });
});
