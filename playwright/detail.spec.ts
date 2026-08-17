import { expect, test } from '@playwright/test';

import { mockExternalApis } from './helpers/mock-api';
import { appPath } from './helpers/paths';

/** Encoded token for blog_id 101 (matches `encodeBlogIdParam`). */
const ENCODED_BLOG_101 = 'DxUND1tDUUU';

test.describe('Detail pages', () => {
  test.beforeEach(async ({ page }) => {
    await mockExternalApis(page);
  });

  test('story detail route renders main content', async ({ page }) => {
    await page.goto(appPath(`/stories/${ENCODED_BLOG_101}`));
    await expect(
      page.getByRole('heading', {
        name: /Creating Impact Through Community Service/i,
      }),
    ).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('article')).toBeVisible();
  });

  test('podcast detail route renders main content', async ({ page }) => {
    await page.goto(appPath('/podcasts/my-journey'));
    await expect(page.locator('#main-content').first()).toBeVisible({
      timeout: 15_000,
    });
  });

  test('encoded story detail URL hides raw numeric id in the path', async ({
    page,
  }) => {
    const token = ENCODED_BLOG_101;
    await page.goto(appPath(`/stories/${token}`));
    await expect(page).toHaveURL(
      new RegExp(
        `${appPath('/stories/')}${token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`,
      ),
    );
    expect(page.url()).not.toMatch(/\/stories\/101(?:\/|$|\?)/);
  });
});
