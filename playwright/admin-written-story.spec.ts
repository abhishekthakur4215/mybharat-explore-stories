import { expect, test } from '@playwright/test';

import { openAuthedPage } from './helpers/admin';

test.describe('Create written story', () => {
  test('shows step form and blocks next without required fields', async ({
    page,
  }) => {
    await openAuthedPage(page, '/create-written-story');
    await expect(
      page.getByRole('heading', { name: 'Story Details' }),
    ).toBeVisible();
    await page.getByRole('button', { name: /^Next$/i }).click();
    await expect(page.getByText(/Story title is required/i)).toBeVisible();
  });
});
