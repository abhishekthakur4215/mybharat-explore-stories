import { expect, test } from '@playwright/test';

import { openAuthedPage } from './helpers/admin';

test.describe('Approved submissions', () => {
  test('shows approved heading and published column', async ({ page }) => {
    await openAuthedPage(page, '/approved-submissions');
    await expect(
      page.getByRole('heading', { name: /Approved submissions/i }),
    ).toBeVisible();
    await expect(page.getByRole('columnheader', { name: /Published/i })).toBeVisible();
    await expect(page.getByRole('columnheader', { name: /^District$/i })).toBeVisible();
  });
});
