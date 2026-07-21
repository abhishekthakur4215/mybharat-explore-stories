import { expect, test } from '@playwright/test';

import { mockExternalApis } from './helpers/mock-api';

test.describe('Responsive header', () => {
  test('shows mobile menu control on small viewports', async ({ page }) => {
    await mockExternalApis(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await expect(page.getByLabel('Open menu')).toBeVisible();
  });
});
