import Cookies from 'js-cookie';
import { rest } from 'msw';

import { sampleBlogItem, samplePendingBlogItem } from '@/fixtures/blog';
import { server } from '@/mocks/server';

import {
  approveWrittenStory,
  fetchApprovedWrittenStories,
  fetchBlogDetailsById,
  fetchBlogModerationKpi,
  fetchBlogModerationList,
  fetchPendingWrittenStories,
  fetchRejectedWrittenStories,
  fetchWrittenStoryDetails,
  postBlog,
  rejectWrittenStory,
  updateBlogContent,
  updateBlogModerationStatus,
} from './blog-moderation';

describe('blog-moderation API', () => {
  beforeEach(() => {
    Cookies.set('token', 'cookie-token');
  });

  afterEach(() => {
    Cookies.remove('token');
  });

  it('lists pending blogs for status 3', async () => {
    const result = await fetchBlogModerationList({
      page: 1,
      offset: 10,
      blog_status: [3],
    });
    expect(result.blogs[0]?.blog_id).toBe(samplePendingBlogItem.blog_id);
    expect(result.total).toBe(1);
  });

  it('maps pending / approved / rejected queue rows', async () => {
    const pending = await fetchPendingWrittenStories({ pageSize: 10 });
    expect(pending.rows[0]?.queue).toBe('pending');

    const approved = await fetchApprovedWrittenStories({ pageSize: 10 });
    expect(approved.rows.length).toBeGreaterThan(0);

    const rejected = await fetchRejectedWrittenStories({ pageSize: 10 });
    expect(rejected.total).toBe(0);
  });

  it('fetches blog moderation KPI', async () => {
    const kpi = await fetchBlogModerationKpi();
    expect(kpi.pending).toBeGreaterThanOrEqual(0);
    expect(kpi.this_week).toEqual(
      expect.objectContaining({
        pending: expect.any(Number),
        approved: expect.any(Number),
        rejected: expect.any(Number),
      }),
    );
  });

  it('approves and rejects with expected statuses', async () => {
    let lastStatus: number | undefined;
    server.use(
      rest.post('https://wp.test/update-blog', async (req, res, ctx) => {
        const body = (await req.json()) as {
          blog_status?: number;
          rejection_reason?: string;
        };
        lastStatus = body.blog_status;
        expect(req.headers.get('token')).toBeTruthy();
        return res(ctx.json({ status_code: 200, message: 'ok' }));
      }),
    );

    await approveWrittenStory({ blogId: 101 });
    expect(lastStatus).toBe(1);

    await rejectWrittenStory({ blogId: 101, reason: 'Off topic' });
    expect(lastStatus).toBe(2);
  });

  it('throws when update-blog returns non-200 status_code', async () => {
    server.use(
      rest.post('https://wp.test/update-blog', (_req, res, ctx) =>
        res(ctx.json({ status_code: 400, message: 'Nope' })),
      ),
    );
    await expect(
      updateBlogModerationStatus({ blog_id: 1, blog_status: 1 }),
    ).rejects.toThrow(/Nope/);
  });

  it('sends token header from cookie', async () => {
    let seenToken = '';
    server.use(
      rest.post('https://wp.test/fetch-blog-list', (req, res, ctx) => {
        seenToken = req.headers.get('token') ?? '';
        return res(
          ctx.json({
            status_code: 200,
            data: { blogs: [], pagination: { total: 0 } },
          }),
        );
      }),
    );
    await fetchBlogModerationList({ page: 1, offset: 10, blog_status: [3] });
    expect(seenToken).toBe('cookie-token');
  });

  it('loads written story details from details endpoint', async () => {
    const detail = await fetchWrittenStoryDetails(sampleBlogItem.blog_id);
    expect(detail?.blog.blog_id).toBe(sampleBlogItem.blog_id);
    expect(detail?.content.title).toBeTruthy();
    expect(detail?.meta.id).toBe(`written-${sampleBlogItem.blog_id}`);
  });

  it('fetchBlogDetailsById posts blog_id to fetch-blog-details', async () => {
    let detailsBody: { blog_id?: number } | undefined;
    server.use(
      rest.post('https://wp.test/fetch-blog-details', async (req, res, ctx) => {
        detailsBody = (await req.json()) as { blog_id?: number };
        expect(req.headers.get('token')).toBe('cookie-token');
        return res(
          ctx.json({
            status_code: 200,
            data: samplePendingBlogItem,
          }),
        );
      }),
    );

    const blog = await fetchBlogDetailsById(samplePendingBlogItem.blog_id);
    expect(detailsBody).toEqual({ blog_id: samplePendingBlogItem.blog_id });
    expect(blog?.blog_id).toBe(samplePendingBlogItem.blog_id);
  });

  it('fetchBlogDetailsById returns null on non-200 status', async () => {
    server.use(
      rest.post('https://wp.test/fetch-blog-details', (_req, res, ctx) =>
        res(
          ctx.json({
            status_code: 403,
            message: 'You are not allowed to view this blog',
          }),
        ),
      ),
    );

    await expect(fetchBlogDetailsById(samplePendingBlogItem.blog_id)).resolves.toBeNull();
  });

  it('posts a blog with status 4 for duplicate-as-draft', async () => {
    let lastBody: Record<string, unknown> | undefined;
    server.use(
      rest.post('https://wp.test/post-blog', async (req, res, ctx) => {
        lastBody = (await req.json()) as Record<string, unknown>;
        expect(req.headers.get('token')).toBeTruthy();
        return res(
          ctx.json({
            status_code: 200,
            message: 'ok',
            data: { ...sampleBlogItem, blog_id: 999, blog_status: 4 },
          }),
        );
      }),
    );

    await postBlog({
      blog_title: 'Copy',
      blog_status: 4,
      blog_description: '<p>x</p>',
      category_id: 1,
      category_name: 'Edu',
      blog_cover_image: 'blogs/cover.webp',
      author_country: 'India',
    });

    expect(lastBody).toEqual(
      expect.objectContaining({
        blog_title: 'Copy',
        blog_status: 4,
      }),
    );
  });

  it('accepts queued post-blog responses as success', async () => {
    server.use(
      rest.post('https://wp.test/post-blog', (_req, res, ctx) =>
        res(
          ctx.json({
            status_code: 202,
            message: 'Blog queued for approval',
          }),
        ),
      ),
    );

    await expect(
      postBlog({
        blog_title: 'Copy',
        blog_status: 4,
        blog_description: '<p>x</p>',
        category_id: 1,
        category_name: 'Edu',
        blog_cover_image: 'blogs/cover.webp',
        author_country: 'India',
      }),
    ).resolves.toBeTruthy();
  });

  it('updates blog content via update-blog with blog_id', async () => {
    let lastBody: Record<string, unknown> | undefined;
    server.use(
      rest.post('https://wp.test/update-blog', async (req, res, ctx) => {
        lastBody = (await req.json()) as Record<string, unknown>;
        expect(req.headers.get('token')).toBeTruthy();
        return res(
          ctx.json({
            status_code: 200,
            message: 'ok',
            data: { ...sampleBlogItem, blog_id: 421, blog_title: 'Edited' },
          }),
        );
      }),
    );

    await updateBlogContent({
      blog_id: 421,
      blog_title: 'Edited',
      blog_status: 3,
      blog_description: '<p>Updated body</p>',
      author_bio: '<p>Bio</p>',
      category_id: 1,
      category_name: 'Volunteering',
      blog_cover_image: '/blogs/cover.webp',
      posted_date: '2026-08-11',
      status_changed_by: '67220076',
    });

    expect(lastBody).toEqual({
      blog_id: 421,
      blog_title: 'Edited',
      blog_status: 3,
      blog_description: '<p>Updated body</p>',
      author_bio: '<p>Bio</p>',
      category_id: 1,
      category_name: 'Volunteering',
      blog_cover_image: '/blogs/cover.webp',
      posted_date: '2026-08-11',
      status_changed_by: '67220076',
    });
  });

  it('throws when content update-blog returns non-200 status_code', async () => {
    server.use(
      rest.post('https://wp.test/update-blog', (_req, res, ctx) =>
        res(ctx.json({ status_code: 400, message: 'Update failed' })),
      ),
    );
    await expect(
      updateBlogContent({
        blog_id: 421,
        blog_title: 'X',
        blog_status: 3,
        blog_description: '<p>x</p>',
        author_bio: '',
        category_id: 1,
        category_name: 'Edu',
        blog_cover_image: '',
        posted_date: '2026-08-11',
      }),
    ).rejects.toThrow(/Update failed/);
  });

  it('falls back to list when details endpoint denies access', async () => {
    server.use(
      rest.post('https://wp.test/fetch-blog-details', (_req, res, ctx) =>
        res(
          ctx.json({
            status_code: 403,
            message: 'You are not allowed to view this blog',
          }),
        ),
      ),
    );
    const detail = await fetchWrittenStoryDetails(samplePendingBlogItem.blog_id, {
      preferredQueue: 'pending',
    });
    expect(detail?.blog.blog_id).toBe(samplePendingBlogItem.blog_id);
  });

  it('throws on HTTP error from WP', async () => {
    server.use(
      rest.post('https://wp.test/fetch-blog-list', (_req, res, ctx) =>
        res(ctx.status(503), ctx.json({ message: 'Unavailable' })),
      ),
    );
    await expect(
      fetchBlogModerationList({ page: 1, offset: 10, blog_status: [3] }),
    ).rejects.toThrow(/Unavailable|503/);
  });
});
