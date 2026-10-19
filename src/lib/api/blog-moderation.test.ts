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
  fetchMyBlogs,
  fetchPendingWrittenStories,
  fetchRejectedWrittenStories,
  fetchWrittenModerationRows,
  fetchWrittenStoryDetails,
  postBlog,
  rejectWrittenStory,
  toPersistedDraftBlogStatus,
  unpublishWrittenStory,
  updateBlogContent,
  updateBlogModerationStatus,
  waitForMyBlogByTitle,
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

  it('lists the signed-in author blogs via fetch-my-blogs', async () => {
    let hitMyBlogs = false;
    server.use(
      rest.post('https://wp.test/fetch-my-blogs', async (_req, res, ctx) => {
        hitMyBlogs = true;
        return res(
          ctx.json({
            status_code: 200,
            data: {
              blogs: [{ ...samplePendingBlogItem, blog_status: 4 }],
              pagination: { total: 1 },
            },
          }),
        );
      }),
    );

    const result = await fetchMyBlogs({
      page: 1,
      offset: 10,
      blog_status: [4, 0, 1, 3, 2],
    });

    expect(hitMyBlogs).toBe(true);
    expect(result.blogs[0]?.blog_status).toBe(4);
    expect(result.total).toBe(1);
  });

  it('maps draft form status 4 to WP draft 4', () => {
    expect(toPersistedDraftBlogStatus(4)).toBe(4);
    expect(toPersistedDraftBlogStatus(3)).toBe(3);
  });

  it('waits until fetch-my-blogs returns the created title', async () => {
    server.use(
      rest.post('https://wp.test/fetch-my-blogs', async (_req, res, ctx) =>
        res(
          ctx.json({
            status_code: 200,
            data: {
              blogs: [
                {
                  ...samplePendingBlogItem,
                  blog_title: 'Heritage Draft',
                  blog_status: 3,
                },
              ],
              pagination: { total: 1 },
            },
          }),
        ),
      ),
    );

    const found = await waitForMyBlogByTitle('Heritage Draft', {
      timeoutMs: 200,
      intervalMs: 20,
    });
    expect(found?.blog_title).toBe('Heritage Draft');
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

    await unpublishWrittenStory({ blogId: 101 });
    expect(lastStatus).toBe(0);

    await rejectWrittenStory({ blogId: 101, reason: 'Off topic' });
    expect(lastStatus).toBe(2);
  });

  it('throws when update-blog returns 400 status_code', async () => {
    server.use(
      rest.post('https://wp.test/update-blog', (_req, res, ctx) =>
        res(ctx.json({ status_code: 400, message: 'Nope' })),
      ),
    );
    await expect(
      updateBlogModerationStatus({ blog_id: 1, blog_status: 1 }),
    ).rejects.toThrow(/Nope/);
  });

  it('accepts HTTP 200 update-blog envelopes that are not status_code 200', async () => {
    const cases: unknown[] = [
      { status_code: 1, message: 'Published' },
      { status_code: 2, message: 'Rejected' },
      { status_code: 202, message: 'Queued' },
      { success: true, message: 'Updated' },
      { message: 'ok' },
    ];

    for (const body of cases) {
      server.use(
        rest.post('https://wp.test/update-blog', (_req, res, ctx) =>
          res(ctx.json(body)),
        ),
      );
      await expect(
        updateBlogModerationStatus({ blog_id: 1, blog_status: 1 }),
      ).resolves.toBeUndefined();
    }
  });

  it('throws when update-blog returns success false', async () => {
    server.use(
      rest.post('https://wp.test/update-blog', (_req, res, ctx) =>
        res(ctx.json({ success: false, message: 'Not allowed' })),
      ),
    );
    await expect(
      updateBlogModerationStatus({ blog_id: 1, blog_status: 1 }),
    ).rejects.toThrow(/Not allowed/);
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

  it('accepts post-blog 202 queued-as-draft with title-only data', async () => {
    server.use(
      rest.post('https://wp.test/post-blog', (_req, res, ctx) =>
        res(
          ctx.json({
            success: true,
            status_code: 202,
            data: { blog_title: 'Platforms for Talent and Leadership' },
            message: 'Blog queued as draft',
          }),
        ),
      ),
    );

    await expect(
      postBlog({
        blog_title: 'Platforms for Talent and Leadership',
        blog_status: 4,
        blog_description: '<p>x</p>',
        category_id: 1,
        category_name: 'Edu',
        blog_cover_image: 'blogs/cover.webp',
        author_country: 'India',
      }),
    ).resolves.toEqual(
      expect.objectContaining({
        blog_title: 'Platforms for Talent and Leadership',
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

  it('accepts post-blog 202 even without a queued message', async () => {
    server.use(
      rest.post('https://wp.test/post-blog', (_req, res, ctx) =>
        res(
          ctx.json({
            status_code: 202,
            message: 'OK',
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

  it('throws when post-blog returns a 4xx status_code', async () => {
    server.use(
      rest.post('https://wp.test/post-blog', (_req, res, ctx) =>
        res(ctx.json({ status_code: 400, message: 'Title is required' })),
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
    ).rejects.toThrow(/Title is required/);
  });

  it('updates blog content via update-my-blog with blog_id', async () => {
    let lastBody: Record<string, unknown> | undefined;
    server.use(
      rest.post('https://wp.test/update-my-blog', async (req, res, ctx) => {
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
      blog_description: '<p>Updated body</p>',
      category_name: 'Volunteering',
      blog_cover_image: '/blogs/cover.webp',
      author_country: 'India',
      author_state: 'UTTAR PRADESH',
      author_district: 'LUCKNOW',
      author_bio: 'Author bio text',
      blog_status: 3,
    });

    expect(lastBody).toEqual({
      blog_id: 421,
      blog_title: 'Edited',
      blog_description: '<p>Updated body</p>',
      category_name: 'Volunteering',
      blog_cover_image: '/blogs/cover.webp',
      author_country: 'India',
      author_state: 'UTTAR PRADESH',
      author_district: 'LUCKNOW',
      author_bio: 'Author bio text',
      blog_status: 3,
    });
  });

  it('accepts queued update-my-blog 202 as success', async () => {
    server.use(
      rest.post('https://wp.test/update-my-blog', (_req, res, ctx) =>
        res(
          ctx.json({
            status_code: 202,
            message: 'Blog update queued successfully',
          }),
        ),
      ),
    );

    await expect(
      updateBlogContent({
        blog_id: 421,
        blog_title: 'Edited',
        blog_description: '<p>Updated body</p>',
        category_name: 'Volunteering',
        blog_cover_image: '/blogs/cover.webp',
        author_country: 'India',
        author_state: 'UTTAR PRADESH',
        author_district: 'LUCKNOW',
        author_bio: 'Author bio text',
        blog_status: 3,
      }),
    ).resolves.toBeTruthy();
  });

  it('throws when content update-my-blog returns non-200 status_code', async () => {
    server.use(
      rest.post('https://wp.test/update-my-blog', (_req, res, ctx) =>
        res(ctx.json({ status_code: 400, message: 'Update failed' })),
      ),
    );
    await expect(
      updateBlogContent({
        blog_id: 421,
        blog_title: 'X',
        blog_description: '<p>x</p>',
        category_name: 'Edu',
        blog_cover_image: '',
        author_country: 'India',
        author_state: '',
        author_district: '',
        author_bio: '',
        blog_status: 3,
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

  it('sends from_date + to_date (To defaults to today) for a From-only date filter', async () => {
    let body: Record<string, unknown> = {};
    server.use(
      rest.post('https://wp.test/fetch-blog-list', async (req, res, ctx) => {
        body = (await req.json()) as Record<string, unknown>;
        return res(
          ctx.json({
            status_code: 200,
            data: { blogs: [], pagination: { total: 0 } },
          }),
        );
      }),
    );

    await fetchWrittenModerationRows({
      queue: 'pending',
      filters: { dateFrom: '2026-10-01', dateTo: '' },
      page: 1,
      pageSize: 10,
    });

    expect(body.from_date).toBe('2026-10-01');
    expect(typeof body.to_date).toBe('string');
    expect(body.to_date as string).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    // Date filtering is driven only by from_date/to_date; posted_date must not
    // carry the From date (it is sent empty and dropped by the request compactor).
    expect(body.posted_date ?? '').toBe('');
  });

  it('preserves the selected range when both dates are provided', async () => {
    let body: Record<string, unknown> = {};
    server.use(
      rest.post('https://wp.test/fetch-blog-list', async (req, res, ctx) => {
        body = (await req.json()) as Record<string, unknown>;
        return res(
          ctx.json({
            status_code: 200,
            data: { blogs: [], pagination: { total: 0 } },
          }),
        );
      }),
    );

    await fetchWrittenModerationRows({
      queue: 'pending',
      filters: { dateFrom: '2026-10-01', dateTo: '2026-10-10' },
      page: 1,
      pageSize: 10,
    });

    expect(body.from_date).toBe('2026-10-01');
    expect(body.to_date).toBe('2026-10-10');
  });

  it('omits date fields when no date filter is applied', async () => {
    let body: Record<string, unknown> = {};
    server.use(
      rest.post('https://wp.test/fetch-blog-list', async (req, res, ctx) => {
        body = (await req.json()) as Record<string, unknown>;
        return res(
          ctx.json({
            status_code: 200,
            data: { blogs: [], pagination: { total: 0 } },
          }),
        );
      }),
    );

    await fetchWrittenModerationRows({
      queue: 'pending',
      filters: { dateFrom: '', dateTo: '' },
      page: 1,
      pageSize: 10,
    });

    expect(body.from_date).toBeUndefined();
    expect(body.to_date).toBeUndefined();
  });
});
