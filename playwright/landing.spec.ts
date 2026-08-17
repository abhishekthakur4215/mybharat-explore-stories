import { expect, test } from '@playwright/test';

import { mockExternalApis } from './helpers/mock-api';
import { appPath } from './helpers/paths';

test.describe('Landing page', () => {
  test.beforeEach(async ({ page }) => {
    await mockExternalApis(page);
  });

  test('loads home and shows main landmark', async ({ page }) => {
    await page.goto(appPath('/'));
    await expect(page.locator('#main-content')).toBeVisible();
    await expect(page.locator('.site-header-font')).toBeVisible();
  });

  test('keeps header fixed while scrolling', async ({ page }) => {
    await page.goto(appPath('/'));
    const header = page.locator('.site-header-font');
    await expect(header).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, 800));
    await expect(header).toBeVisible();
    const top = await header.evaluate((el) => el.getBoundingClientRect().top);
    expect(top).toBeLessThanOrEqual(1);
  });
});
