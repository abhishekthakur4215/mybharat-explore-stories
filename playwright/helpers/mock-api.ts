import type { Page, Route } from '@playwright/test';

const youthProfileBody = {
  status: true,
  data: {
    first_name: 'E2E',
    last_name: 'Tester',
    user_type: 2,
    id: 42,
    user_email: 'e2e@test.local',
  },
};

const sampleArticleApiItem = {
  article_id: 27,
  id: 'article-uuid-e2e',
  title: 'E2E Test Article',
  article_title: 'E2E Test Article',
  article_summary: 'Short summary for E2E',
  article_description: '<p>Article body for E2E testing.</p>',
  category_name: 'Youth Stories',
  category_id: 10,
  author_name: 'E2E Tester',
  author_user_id: 42,
  article_status: 3,
  posted_date: '2026-07-17',
  tags: [{ id: 1, name: 'leadership' }],
  engagement: { view_count: 12, like_count: 3, liked_by_me: false },
};

const sampleBlogItem = {
  blog_id: 101,
  blog_title: 'Learning Today, Leading Tomorrow',
  blog_description: '<p>Blog body</p>',
  category_name: 'Youth Stories',
  blog_status: 3,
  author_name: 'E2E Tester',
  author_user_id: 42,
  posted_date: '2026-07-15',
};

const sampleBlogElkSource = {
  blog_id: 101,
  blog_title: 'Creating Impact Through Community Service',
  blog_description:
    'A story of youth participation in volunteer initiatives and efforts towards improving local communities.',
  category_name: 'Experiential Learning',
  blog_status: 1,
  posted_date: '2026-07-15',
  author_name: 'Rahul Verma',
  author_state: 'Maharashtra',
};

const samplePodcastSeo = {
  id: 'my-journey',
  title: 'My Journey with MY Bharat',
  post_title: 'My Journey with MY Bharat',
  status: 'pending',
  description: 'Youth podcast episode',
};

function shouldMockSearchApi(url: string): boolean {
  return url.includes('search-api') || url.includes('ELK');
}

function shouldMockPodcastSeo(url: string): boolean {
  return url.includes('get-podcast-seo') || url.includes('getPodcastSeo');
}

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

function shouldMockArticlesApi(url: string): boolean {
  return url.includes('api-beta.mybharats.in') && url.includes('/articles');
}

function shouldMockFeaturedApi(url: string): boolean {
  return url.includes('stories/v1') || url.includes('fetch-featured');
}

function shouldMockYouthProfile(url: string): boolean {
  if (shouldMockArticlesApi(url)) return false;
  return (
    url.includes('getYouthProfile') ||
    url.includes('/public-profile/') ||
    url.includes('api-beta.mybharats.in')
  );
}

function isLocalAppRequest(url: string): boolean {
  try {
    const { hostname, pathname } = new URL(url);
    const isLocal =
      hostname === '127.0.0.1' ||
      hostname === 'localhost' ||
      hostname === '[::1]';
    return isLocal && pathname.includes('/success-stories');
  } catch {
    return false;
  }
}

function isLocalRequest(url: string): boolean {
  try {
    const { hostname } = new URL(url);
    return (
      hostname === '127.0.0.1' ||
      hostname === 'localhost' ||
      hostname === '[::1]'
    );
  } catch {
    return false;
  }
}

function shouldMockCms(url: string): boolean {
  // App routes like `/review-submission/podcast/:id` must not match CMS mocks.
  if (isLocalAppRequest(url)) return false;

  return (
    url.includes('blog_listing') ||
    url.includes('/blogs/') ||
    url.includes('wp-json') ||
    url.includes('fetch-blog') ||
    url.includes('fetch-my-blogs') ||
    url.includes('update-blog') ||
    url.includes('update-my-blog') ||
    url.includes('ws-beta.mybharats.in') ||
    url.includes('podcast_listing') ||
    url.includes('wp-beta.mybharats.in') ||
    url.includes('cdn-beta.mybharats.in')
  );
}

async function mockArticlesApi(route: Route, url: string) {
  if (url.includes('moderation') || url.includes('kpi')) {
    await fulfillJson(route, {
      data: { rows: [], total: 0 },
      meta: { total: 0, page: 1, limit: 20 },
    });
    return;
  }
  if (url.includes('my-articles') || url.includes('list-articles')) {
    await fulfillJson(route, {
      data: [sampleArticleApiItem],
      meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });
    return;
  }
  if (url.includes('fetch-article') && !url.includes('engagement')) {
    await fulfillJson(route, { data: sampleArticleApiItem });
    return;
  }
  if (url.includes('engagement')) {
    await fulfillJson(route, {
      data: {
        article_id: 27,
        view_count: 12,
        like_count: 3,
        liked_by_me: false,
      },
    });
    return;
  }
  await fulfillJson(route, { data: sampleArticleApiItem });
}

/** Intercept outbound APIs so E2E never hits real WP/CDN. */
export async function mockExternalApis(page: Page) {
  await page.route('**/*', async (route) => {
    const url = route.request().url();

    if (shouldMockFeaturedApi(url)) {
      await fulfillJson(route, {
        data: { items: [], pagination: { total: 0, page: 1, per_page: 20 } },
      });
      return;
    }

    if (shouldMockSearchApi(url)) {
      await fulfillJson(route, {
        statusCode: 200,
        total: 1,
        records: [{ _source: sampleBlogElkSource }],
      });
      return;
    }

    if (shouldMockPodcastSeo(url)) {
      await fulfillJson(route, { podcast: samplePodcastSeo, data: samplePodcastSeo });
      return;
    }

    if (shouldMockArticlesApi(url)) {
      await mockArticlesApi(route, url);
      return;
    }

    if (shouldMockYouthProfile(url)) {
      await fulfillJson(route, youthProfileBody);
      return;
    }

    if (shouldMockCms(url)) {
      if (url.includes('update-blog') || url.includes('update-my-blog')) {
        await fulfillJson(route, { status_code: 200, message: 'ok' });
        return;
      }
      if (url.includes('get-detail-admin') || url.includes('getPodcastAdmin')) {
        await fulfillJson(route, { podcast: samplePodcastSeo, data: samplePodcastSeo });
        return;
      }
      if (url.includes('get-podcast-admin') || url.includes('getPodcastAdmin')) {
        await fulfillJson(route, { podcast: samplePodcastSeo, data: samplePodcastSeo });
        return;
      }
      if (url.includes('fetch-blog-list') || url.includes('fetch-my-blogs')) {
        await fulfillJson(route, {
          status_code: 200,
          data: { blogs: [sampleBlogItem], total: 1 },
        });
        return;
      }
      if (url.includes('fetch-blog-details')) {
        await fulfillJson(route, {
          status_code: '200',
          data: sampleBlogItem,
        });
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

    if (isLocalRequest(url)) {
      await route.continue();
      return;
    }

    await route.abort('blockedbyclient');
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
