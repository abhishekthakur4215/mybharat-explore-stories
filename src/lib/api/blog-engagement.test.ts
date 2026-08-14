import Cookies from 'js-cookie';
import { rest } from 'msw';

import { server } from '@/mocks/server';

import {
  addBlogLike,
  fetchBlogEngagement,
  fetchBlogEngagementBatch,
  recordBlogView,
  removeBlogLike,
} from './blog-engagement';

const WP = 'https://wp.test';

describe('blog engagement API client', () => {
  beforeEach(() => {
    Cookies.set('token', 'cookie-token');
  });

  afterEach(() => {
    Cookies.remove('token');
  });

  it('fetches engagement and normalizes counts', async () => {
    await expect(fetchBlogEngagement(101)).resolves.toEqual({
      blog_id: 101,
      view_count: 15,
      like_count: 5,
      liked_by_me: false,
    });
  });

  it('unwraps likes/views aliases and array payloads', async () => {
    server.use(
      rest.post(`${WP}/fetch-blog-engagement`, async (req, res, ctx) => {
        const body = (await req.json()) as { blog_ids?: number[] };
        expect(body.blog_ids).toEqual([515]);
        return res(
          ctx.json({
            status_code: 200,
            data: [{ blog_id: 515, likes: 3, views: 9, liked: true }],
          }),
        );
      }),
    );

    await expect(fetchBlogEngagement(515)).resolves.toEqual({
      blog_id: 515,
      view_count: 9,
      like_count: 3,
      liked_by_me: true,
    });
  });

  it('reads WP data.items with total_like / like_status', async () => {
    server.use(
      rest.post(`${WP}/fetch-blog-engagement`, async (_req, res, ctx) =>
        res(
          ctx.json({
            success: true,
            status_code: 200,
            data: {
              items: [
                {
                  blog_id: 501,
                  total_like: 4,
                  total_view: 11,
                  like_status: 1,
                },
              ],
            },
            message: 'Blog engagement fetched successfully',
          }),
        ),
      ),
    );

    await expect(fetchBlogEngagement(501)).resolves.toEqual({
      blog_id: 501,
      view_count: 11,
      like_count: 4,
      liked_by_me: true,
    });
  });

  it('unwraps nested keyed rows and likes_count aliases', async () => {
    server.use(
      rest.post(`${WP}/fetch-blog-engagement`, async (_req, res, ctx) =>
        res(
          ctx.json({
            status_code: 200,
            data: {
              blogs: {
                0: {
                  blog_id: '501',
                  likes_count: 2,
                  views_count: 7,
                  is_liked: 1,
                },
              },
            },
          }),
        ),
      ),
    );

    await expect(fetchBlogEngagement(501)).resolves.toEqual({
      blog_id: 501,
      view_count: 7,
      like_count: 2,
      liked_by_me: true,
    });
  });

  it('batch-fetches blog engagement for multiple written stories', async () => {
    server.use(
      rest.post(`${WP}/fetch-blog-engagement`, async (req, res, ctx) => {
        const body = (await req.json()) as { blog_ids?: number[] };
        expect(body.blog_ids).toEqual([501, 502]);
        return res(
          ctx.json({
            status_code: 200,
            data: [
              { blog_id: 501, views: 7, likes: 2, liked: true },
              { blog_id: 502, views: 9, likes: 3, liked: false },
            ],
          }),
        );
      }),
    );

    await expect(fetchBlogEngagementBatch([501, 502])).resolves.toEqual(
      new Map([
        [501, { blog_id: 501, view_count: 7, like_count: 2, liked_by_me: true }],
        [502, { blog_id: 502, view_count: 9, like_count: 3, liked_by_me: false }],
      ]),
    );
  });

  it('omits like_count when add-blog-like only returns success', async () => {
    server.use(
      rest.post(`${WP}/add-blog-like`, (_req, res, ctx) =>
        res(
          ctx.status(201),
          ctx.json({ success: true, status_code: 201, message: 'Liked' }),
        ),
      ),
    );

    await expect(addBlogLike(501)).resolves.toEqual({
      blog_id: 501,
      liked_by_me: true,
    });
  });

  it('posts blog_id JSON body on like, unlike, and view', async () => {
    const captured: Record<string, { auth: string | null; body: unknown }> = {};

    server.use(
      rest.post(`${WP}/add-blog-like`, async (req, res, ctx) => {
        captured.like = {
          auth: req.headers.get('authorization'),
          body: await req.json(),
        };
        return res(
          ctx.status(201),
          ctx.json({
            data: { blog_id: 515, like_count: 6, liked_by_me: true },
          }),
        );
      }),
      rest.post(`${WP}/remove-blog-like`, async (req, res, ctx) => {
        captured.unlike = {
          auth: req.headers.get('authorization'),
          body: await req.json(),
        };
        return res(
          ctx.json({
            data: { blog_id: 515, like_count: 5, liked_by_me: false },
          }),
        );
      }),
      rest.post(`${WP}/record-blog-view`, async (req, res, ctx) => {
        captured.view = {
          auth: req.headers.get('authorization'),
          body: await req.json(),
        };
        return res(
          ctx.status(201),
          ctx.json({ data: { blog_id: 515, view_count: 16 } }),
        );
      }),
    );

    await expect(addBlogLike(515)).resolves.toMatchObject({
      blog_id: 515,
      like_count: 6,
      liked_by_me: true,
    });
    await expect(removeBlogLike(515)).resolves.toMatchObject({
      blog_id: 515,
      like_count: 5,
      liked_by_me: false,
    });
    await expect(recordBlogView(515)).resolves.toEqual({
      blog_id: 515,
      view_count: 16,
    });

    for (const key of ['like', 'unlike', 'view'] as const) {
      expect(captured[key]?.auth).toBe('Bearer cookie-token');
      expect(captured[key]?.body).toEqual({ blog_id: 515 });
    }
  });

  it('does not invent view_count when like/unlike omit it', async () => {
    const liked = await addBlogLike(101);
    const unliked = await removeBlogLike(101);
    expect(liked).not.toHaveProperty('view_count');
    expect(unliked).not.toHaveProperty('view_count');
  });

  it('surfaces duplicate-like conflicts as 409', async () => {
    server.use(
      rest.post(`${WP}/add-blog-like`, (_req, res, ctx) =>
        res(ctx.status(409), ctx.json({ message: 'Already liked' })),
      ),
    );
    await expect(addBlogLike(101)).rejects.toMatchObject({
      status: 409,
      message: 'Already liked',
    });
  });

  it('surfaces missing unlike as 404', async () => {
    server.use(
      rest.post(`${WP}/remove-blog-like`, (_req, res, ctx) =>
        res(ctx.status(404), ctx.json({ message: 'Like not found' })),
      ),
    );
    await expect(removeBlogLike(101)).rejects.toMatchObject({
      status: 404,
      message: 'Like not found',
    });
  });
});
