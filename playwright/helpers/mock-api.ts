import type { Page, Route } from '@playwright/test';

const youthProfileBody = {
  status: true,
  data: {
    first_name: 'E2E',
    last_name: 'Tester',
    user_type: 2,
    id: 1,
    user_email: 'e2e@test.local',
  },
};

async function fulfillJson(route: Route, body: unknown, status = 200) {
  if (route.request().method() === 'OPTIONS') {
    await route.fulfill({
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
        'Access-Control-Allow-Headers': '*',
      },
    });
    return;
  }

  await route.fulfill({
    status,
    contentType: 'application/json',
    headers: {
      'Access-Control-Allow-Origin': '*',
    },
    body: JSON.stringify(body),
  });
}

function shouldMockYouthProfile(url: string): boolean {
  return (
    url.includes('getYouthProfile') ||
    url.includes('/public-profile/') ||
    url.includes('api-beta.mybharats.in')
  );
}

function shouldMockCms(url: string): boolean {
  return (
    url.includes('blog_listing') ||
    url.includes('/blogs/') ||
    url.includes('wp-json') ||
    url.includes('fetch-blog') ||
    url.includes('update-blog') ||
    url.includes('ws-beta.mybharats.in') ||
    url.includes('podcast_listing') ||
    url.includes('/podcast/') ||
    url.includes('wp-podcasts.mybharats.in') ||
    url.includes('cdn-wp.mybharats.in') ||
    url.includes('cdn-beta.mybharats.in')
  );
}

/** Intercept outbound APIs so E2E never hits real WP/CDN. */
export async function mockExternalApis(page: Page) {
  await page.route('**/*', async (route) => {
    const url = route.request().url();

    if (shouldMockYouthProfile(url)) {
      await fulfillJson(route, youthProfileBody);
      return;
    }

    if (shouldMockCms(url)) {
      if (url.includes('update-blog')) {
        await fulfillJson(route, { status_code: 200, message: 'ok' });
        return;
      }
      if (url.includes('blog_listing') || url.includes('/blogs/')) {
        await fulfillJson(route, {
          blogs: [],
          total: 0,
          pagination: {
            total: 0,
            per_page: 100,
            current_page: 1,
            total_pages: 0,
          },
          generated_at: '2026-07-17T00:00:00Z',
        });
        return;
      }
      await fulfillJson(route, {
        status_code: 200,
        data: { blogs: [], pagination: { total: 0 }, podcasts: [] },
        success: true,
        podcasts: [],
      });
      return;
    }

    await route.continue();
  });
}

/** Seed a session cookie so admin/moderation layouts can call profile APIs. */
export async function seedAuthCookie(page: Page) {
  await page.context().addCookies([
    {
      name: 'token',
      value: 'e2e-token',
      url: 'http://127.0.0.1:3005',
    },
  ]);
}
