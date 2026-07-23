import { expect, test } from '@playwright/test';

import { openAuthedPage } from './helpers/admin';

test.describe('Pending submissions', () => {
  test('shows pending heading and stats region', async ({ page }) => {
    await openAuthedPage(page, '/pending-submissions');
    await expect(
      page.getByRole('heading', { name: /Pending submissions/i }),
    ).toBeVisible();
    await expect(page.getByLabel('Moderation summary')).toBeVisible();
  });

  test('renders content type tabs', async ({ page }) => {
    await openAuthedPage(page, '/pending-submissions');
    await expect(page.getByRole('tab', { name: 'Written Stories' })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Podcasts' })).toBeVisible();
  });
});
