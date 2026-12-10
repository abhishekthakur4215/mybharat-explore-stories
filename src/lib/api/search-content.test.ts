import { rest } from 'msw';

import { sampleBlogItem } from '@/fixtures/blog';
import { server } from '@/mocks/server';

import {
  fetchBlogByIdFromSearchApi,
  fetchBlogByPublicSlug,
  mapElkBlogSourceToApiItem,
} from './search-content';

describe('search-content API', () => {
  it('maps ELK source rows to BlogApiItem', () => {
    const item = mapElkBlogSourceToApiItem({
      blog_id: 101,
      blog_title: 'Title',
      blog_description: 'Body',
      category_id: 1,
      category_name: 'Youth',
      blog_cover_image: '/cover.jpg',
      posted_date: '2026-01-01',
      blog_status: 1,
      author_user_id: 1,
      author_user_mbp_id: 'mbp',
      author_name: 'Author',
      blog_post_code: 9001,
      author_state_id: 35,
    });
    expect(item?.blog_id).toBe(101);
    expect(item?.blog_title).toBe('Title');
    expect(item?.author_state_id).toBe(35);
  });

  it('resolves state-name aliases when ELK provides a numeric state', () => {
    const item = mapElkBlogSourceToApiItem({
      blog_id: 102,
      blog_title: 'Title',
      author_state: '35',
      state_name: 'UTTAR PRADESH',
    });

    expect(item?.author_state).toBe('UTTAR PRADESH');
    expect(item?.author_state_id).toBe(35);
    expect(item?.state).toBe('UTTAR PRADESH');
  });

  it('fetches published blog by id from search API', async () => {
    const blog = await fetchBlogByIdFromSearchApi(sampleBlogItem.blog_id);
    expect(blog?.blog_id).toBe(sampleBlogItem.blog_id);
  });

  it('posts blog detail lookup with id filter only', async () => {
    type BlogSearchRequestBody = {
      page?: number;
      limit?: number;
      filters?: Record<string, unknown>;
    };
    const capturedRequest: { body: BlogSearchRequestBody | null } = {
      body: null,
    };

    server.use(
      rest.post('https://search-api.test/blogs', async (req, res, ctx) => {
        capturedRequest.body = (await req.json()) as BlogSearchRequestBody;
        return res(
          ctx.json({
            statusCode: 201,
            total: 1,
            records: [{ _source: sampleBlogItem }],
          }),
        );
      }),
    );

    await expect(
      fetchBlogByIdFromSearchApi(sampleBlogItem.blog_id),
    ).resolves.toMatchObject({ blog_id: sampleBlogItem.blog_id });

    const requestBody = capturedRequest.body;
    expect(requestBody).not.toBeNull();
    expect(requestBody).toMatchObject({
      page: 1,
      limit: 1,
      filters: { id: sampleBlogItem.blog_id },
    });
    expect(requestBody?.filters).not.toHaveProperty('blog_status');
  });

  it('returns null for missing blog', async () => {
    await expect(fetchBlogByIdFromSearchApi(99999)).resolves.toBeNull();
  });

  it('fetches blog by encoded public slug', async () => {
    const { encodeBlogIdParam } = await import('@/lib/id-crypto');
    const encoded = await fetchBlogByPublicSlug(
      encodeBlogIdParam(sampleBlogItem.blog_id),
    );
    expect(encoded?.blog_id).toBe(sampleBlogItem.blog_id);
  });

  it('posts blog list pages with page and limit', async () => {
    let requestBody: { page?: number; limit?: number } | null = null;
    server.use(
      rest.post('https://search-api.test/blogs', async (req, res, ctx) => {
        requestBody = (await req.json()) as typeof requestBody;
        return res(
          ctx.json({
            statusCode: 201,
            total: 71,
            records: [{ _source: sampleBlogItem }],
          }),
        );
      }),
    );

    const { fetchBlogsPageFromSearchApi } = await import('./search-content');
    const page = await fetchBlogsPageFromSearchApi({ page: 1, limit: 4 });
    expect(page.total).toBe(71);
    expect(page.items).toHaveLength(1);
    expect(requestBody).toMatchObject({ page: 1, limit: 4 });
  });

  it('posts article list pages with page and limit', async () => {
    let requestBody: { page?: number; limit?: number } | null = null;
    server.use(
      rest.post('https://search-api.test/articles', async (req, res, ctx) => {
        requestBody = (await req.json()) as typeof requestBody;
        return res(
          ctx.json({
            statusCode: 201,
            total: 71,
            records: [
              {
                _source: {
                  article_id: 1,
                  article_title: 'The Future of AI in Everyday Life',
                  summary: 'Artificial intelligence',
                  article_status: 1,
                  published_at: '2026-01-01',
                },
              },
            ],
          }),
        );
      }),
    );

    const { fetchArticlesPageFromSearchApi } = await import('./search-content');
    const page = await fetchArticlesPageFromSearchApi({ page: 1, limit: 4 });
    expect(page.total).toBe(71);
    expect(page.items).toHaveLength(1);
    expect(requestBody).toMatchObject({ page: 1, limit: 4 });
  });

  it('fetches articles from ELK search API', async () => {
    const { fetchArticlesFromSearchApi } = await import('./search-content');
    const articles = await fetchArticlesFromSearchApi({
      page: 1,
      limit: 10,
      sort: [{ published_at: 'desc' }],
    });
    expect(articles.length).toBeGreaterThan(0);
    expect(articles[0].article_title).toBe('The Future of AI in Everyday Life');
    expect(articles[0].summary).toContain('Artificial intelligence');
    expect(articles[0].category_name).toBe('Innovation & Entrepreneurship');
    expect(articles[0].author_district).toBe('Lucknow');
    expect(articles[0].author_state).toBe('Uttar Pradesh');
  });

  it('walks ELK article pages for the full catalog', async () => {
    const { fetchAllArticlesFromSearchApi } = await import('./search-content');
    const articles = await fetchAllArticlesFromSearchApi({
      sort: [{ published_at: 'desc' }],
    });
    expect(articles.length).toBeGreaterThan(0);
    expect(articles[0].article_title).toBe('The Future of AI in Everyday Life');
  });

  it('fetches article dropdown tags and categories', async () => {
    const {
      fetchArticleDropdownTags,
      fetchArticleDropdownCategories,
    } = await import('./search-content');

    const tags = await fetchArticleDropdownTags({ limit: 10, after_key: null });
    expect(tags).toMatchObject({ statusCode: 200 });

    const categories = await fetchArticleDropdownCategories({
      limit: 10,
      after_key: null,
    });
    expect(categories).toMatchObject({ statusCode: 200 });
  });

  it('returns null when search API errors', async () => {
    server.use(
      rest.post('https://search-api.test/blogs', (_req, res) =>
        res.networkError('down'),
      ),
    );
    await expect(fetchBlogByIdFromSearchApi(sampleBlogItem.blog_id)).resolves.toBeNull();
  });

  it('posts reel list pages with page, limit, and optional filters', async () => {
    let requestBody: {
      page?: number;
      limit?: number;
      from_date?: string;
      to_date?: string;
      creator_state?: string | string[];
      creator_district?: string | string[];
      category_name?: string | string[];
      sort?: unknown;
    } | null = null;
    server.use(
      rest.post('https://search-api.test/reels_list', async (req, res, ctx) => {
        requestBody = (await req.json()) as typeof requestBody;
        return res(
          ctx.json({
            statusCode: 200,
            total: 2,
            records: [
              {
                _source: {
                  id: 'reel-1',
                  title: 'Learning Today, Leading Tomorrow',
                  category_name: 'Volunteering',
                  creator_name: 'Sneha Verma',
                  creator_state: 'Rajasthan',
                  creator_district: 'Jaipur',
                  published_at: '2026-10-15T10:00:00Z',
                  like_count: 3200,
                  view_count: 12400,
                  duration_sec: 36,
                  thumbnail_url: '/images/journeys/reel-1.jpg',
                },
              },
            ],
          }),
        );
      }),
    );

    const { fetchReelsPageFromSearchApi } = await import('./search-content');
    const page = await fetchReelsPageFromSearchApi({
      page: 1,
      limit: 4,
      from_date: '2026-09-01',
      to_date: '2026-11-07',
      creator_state: ['Rajasthan', 'Assam'],
      creator_district: ['Jaipur', 'Bongaigaon'],
      category_name: ['Volunteering', 'Events'],
    });

    expect(page.total).toBe(2);
    expect(page.items).toHaveLength(1);
    expect(page.items[0].title).toBe('Learning Today, Leading Tomorrow');
    expect(requestBody).toMatchObject({
      page: 1,
      limit: 4,
      from_date: '2026-09-01',
      to_date: '2026-11-07',
      creator_state: ['Rajasthan', 'Assam'],
      creator_district: ['Jaipur', 'Bongaigaon'],
      category_name: ['Volunteering', 'Events'],
      sort: [{ published_at: { order: 'desc' } }],
    });
  });
});
