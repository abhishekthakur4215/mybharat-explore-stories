import { expect, test } from '@playwright/test';

import { mockExternalApis, seedAuthCookie } from './helpers/mock-api';
import { APP_BASE_PATH, appPath } from './helpers/paths';

type PageRoute = {
  name: string;
  path: string;
  auth?: boolean;
  assert: (page: import('@playwright/test').Page) => Promise<void>;
};

const PUBLIC_PAGES: PageRoute[] = [
  {
    name: 'Landing',
    path: '/',
    assert: async (page) => {
      await expect(page.locator('#main-content')).toBeVisible();
    },
  },
  {
    name: 'Story detail (encoded blog 101)',
    path: '/stories/DxUND1tDUUU',
    assert: async (page) => {
      await expect(
        page.getByRole('heading', {
          name: /Creating Impact Through Community Service/i,
        }),
      ).toBeVisible({ timeout: 15_000 });
    },
  },
  {
    name: 'Podcast detail (my-journey)',
    path: '/podcasts/my-journey',
    assert: async (page) => {
      await expect(page.locator('#main-content').first()).toBeVisible({
        timeout: 15_000,
      });
    },
  },
  {
    name: 'Change article (collective-action)',
    path: '/change/collective-action',
    assert: async (page) => {
      await expect(
        page.getByRole('heading', {
          name: /Creating Change Through Collective Action/i,
        }),
      ).toBeVisible();
    },
  },
  {
    name: 'Community moment (learning-leading)',
    path: '/moments/learning-leading',
    assert: async (page) => {
      await expect(
        page.getByRole('heading', {
          name: /Learning Today, Leading Tomorrow/i,
        }),
      ).toBeVisible();
    },
  },
];

const AUTH_PAGES: PageRoute[] = [
  {
    name: 'My Stories',
    path: '/my-stories',
    auth: true,
    assert: async (page) => {
      await expect(
        page.getByRole('heading', { name: /My Stories/i }),
      ).toBeVisible();
    },
  },
  {
    name: 'Create written story',
    path: '/create-written-story',
    auth: true,
    assert: async (page) => {
      await expect(page.locator('#main-content').first()).toBeVisible();
    },
  },
  {
    name: 'Upload podcast',
    path: '/upload-podcast',
    auth: true,
    assert: async (page) => {
      await expect(page.locator('#main-content').first()).toBeVisible();
    },
  },
  {
    name: 'Upload media',
    path: '/upload-media',
    auth: true,
    assert: async (page) => {
      await expect(page.locator('#main-content').first()).toBeVisible();
    },
  },
  {
    name: 'Upload reel',
    path: '/upload-reel',
    auth: true,
    assert: async (page) => {
      await expect(page.locator('#main-content').first()).toBeVisible();
    },
  },
  {
    name: 'Pending submissions',
    path: '/pending-submissions',
    auth: true,
    assert: async (page) => {
      await expect(
        page.getByRole('heading', { name: /Pending submissions/i }),
      ).toBeVisible();
    },
  },
  {
    name: 'Approved submissions',
    path: '/approved-submissions',
    auth: true,
    assert: async (page) => {
      await expect(
        page.getByRole('heading', { name: /Approved submissions/i }),
      ).toBeVisible();
    },
  },
  {
    name: 'Featured content',
    path: '/featured-content',
    auth: true,
    assert: async (page) => {
      await expect(
        page.getByRole('heading', { name: /Homepage featured content/i }),
      ).toBeVisible();
    },
  },
  {
    name: 'Review written story',
    path: '/review-submission/written/101',
    auth: true,
    assert: async (page) => {
      await expect(
        page.getByRole('heading', { name: 'Review Submission' }),
      ).toBeVisible({
        timeout: 15_000,
      });
    },
  },
  {
    name: 'Review article',
    path: '/review-submission/article/27',
    auth: true,
    assert: async (page) => {
      await expect(
        page.getByRole('heading', { name: 'Review Submission' }),
      ).toBeVisible({
        timeout: 15_000,
      });
    },
  },
  {
    name: 'Review podcast',
    path: '/review-submission/podcast/my-journey',
    auth: true,
    assert: async (page) => {
      await expect(
        page.getByRole('heading', { name: 'Review Submission' }),
      ).toBeVisible({
        timeout: 15_000,
      });
    },
  },
];

async function visitPage(
  page: import('@playwright/test').Page,
  route: PageRoute,
) {
  await mockExternalApis(page);
  if (route.auth) {
    await seedAuthCookie(page);
  }

  const response = await page.goto(
    route.path.startsWith(APP_BASE_PATH) ? route.path : appPath(route.path),
    {
      waitUntil: 'domcontentloaded',
    },
  );

  expect(response?.status(), `${route.name} HTTP status`).toBeLessThan(400);

  if (route.auth) {
    await expect(
      page.locator('[role="status"]', { hasText: 'Loading' }),
    ).toHaveCount(0, { timeout: 20_000 });
  }

  await route.assert(page);
}

test.describe('All pages smoke', () => {
  for (const route of PUBLIC_PAGES) {
    test(`public: ${route.name}`, async ({ page }) => {
      await visitPage(page, route);
    });
  }

  for (const route of AUTH_PAGES) {
    test(`authed: ${route.name}`, async ({ page }) => {
      await visitPage(page, route);
    });
  }
});
