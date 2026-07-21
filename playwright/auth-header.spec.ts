import { expect, test } from '@playwright/test';

import { mockExternalApis } from './helpers/mock-api';

test.describe('Auth header', () => {
  test('shows sign-in for guests', async ({ page }) => {
    await mockExternalApis(page);
    await page.goto('/');
    // Desktop nav may keep Sign In in a visually hidden list; assert presence in DOM.
    await expect(page.getByText('Sign In').first()).toBeAttached();
    await expect(page.locator('.site-header-font')).toBeVisible();
  });
});
