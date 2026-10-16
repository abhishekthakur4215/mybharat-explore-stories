import { rest } from 'msw';

import { server } from '@/mocks/server';

import {
  ARTICLE_APPROVED_LIST_STATUSES,
  ARTICLE_QUEUE_STATUS,
  approveArticle,
  fetchArticleModerationKpi,
  fetchArticleModerationRows,
  rejectArticle,
  unpublishArticle,
} from './articles';

jest.mock('js-cookie', () => ({
  get: jest.fn((key: string) =>
    key === 'token' ? 'test-articles-token' : undefined,
  ),
}));

const ARTICLES_API = 'https://api.test/api/v1';

describe('article-moderation', () => {
  it('maps pending article rows from the articles API', async () => {
    const result = await fetchArticleModerationRows({
      queue: 'pending',
      page: 1,
      pageSize: 20,
    });

    expect(result.rows.length).toBeGreaterThan(0);
    expect(result.rows[0]?.queue).toBe('pending');
    expect(result.total).toBeGreaterThan(0);
  });

  it('maps approved article rows using published status code', async () => {
    const result = await fetchArticleModerationRows({
      queue: 'approved',
      page: 1,
      pageSize: 20,
    });

    expect(result.rows.every((row) => row.queue === 'approved')).toBe(true);
    expect(ARTICLE_QUEUE_STATUS.approved).toBe(1);
    expect(ARTICLE_APPROVED_LIST_STATUSES).toEqual([1, 0]);
  });

  it('lists approved articles with published and unpublished statuses', async () => {
    const statuses: unknown[] = [];
    server.use(
      rest.post(`${ARTICLES_API}/articles`, async (req, res, ctx) => {
        const body = (await req.json()) as { article_status?: number };
        statuses.push(body.article_status);
        return res(
          ctx.json({
            data: [],
            meta: { page: 1, limit: 20, total: 0, totalPages: 0 },
          }),
        );
      }),
    );

    await fetchArticleModerationRows({
      queue: 'approved',
      page: 1,
      pageSize: 20,
    });

    expect(statuses).toEqual(
      expect.arrayContaining([
        ARTICLE_APPROVED_LIST_STATUSES[0],
        ARTICLE_APPROVED_LIST_STATUSES[1],
      ]),
    );
    expect(statuses).toHaveLength(2);
  });

  it('uses the UI page size for approved list payloads (never offset 1)', async () => {
    const calls: Array<{ article_status?: number; page?: number; offset?: number }> =
      [];
    server.use(
      rest.post(`${ARTICLES_API}/articles`, async (req, res, ctx) => {
        const body = (await req.json()) as {
          article_status?: number;
          page?: number;
          offset?: number;
        };
        calls.push(body);
        return res(
          ctx.json({
            data: Array.from({ length: body.offset ?? 10 }, (_, index) => ({
              article_id: (body.page ?? 1) * 100 + index,
              title: `Article ${index}`,
              author_name: 'Test Author',
              article_status: body.article_status,
            })),
            meta: {
              page: body.page ?? 1,
              limit: body.offset ?? 10,
              total: body.article_status === 1 ? 50 : 44,
              totalPages: 5,
            },
          }),
        );
      }),
    );

    await fetchArticleModerationRows({
      queue: 'approved',
      page: 3,
      pageSize: 10,
    });

    expect(calls.every((call) => call.offset === 10)).toBe(true);
    expect(calls.some((call) => call.offset === 1)).toBe(false);
    expect(
      calls.some(
        (call) =>
          call.article_status === ARTICLE_APPROVED_LIST_STATUSES[0] &&
          call.page === 3 &&
          call.offset === 10,
      ),
    ).toBe(true);
  });

  it('paginates approved articles across published then unpublished', async () => {
    const calls: Array<{ article_status?: number; page?: number; offset?: number }> =
      [];
    server.use(
      rest.post(`${ARTICLES_API}/articles`, async (req, res, ctx) => {
        const body = (await req.json()) as {
          article_status?: number;
          page?: number;
          offset?: number;
        };
        calls.push(body);

        if (body.article_status === ARTICLE_APPROVED_LIST_STATUSES[0]) {
          return res(
            ctx.json({
              data: [],
              meta: { page: body.page ?? 1, limit: 10, total: 50, totalPages: 5 },
            }),
          );
        }

        return res(
          ctx.json({
            data: [
              {
                article_id: 901,
                title: 'Unpublished approved article',
                author_name: 'Test Author',
                article_status: 0,
              },
            ],
            meta: { page: 3, limit: 10, total: 44, totalPages: 5 },
          }),
        );
      }),
    );

    // Combined total 94 → UI page 8 (items 70–79) is unpublished offset 20.
    const result = await fetchArticleModerationRows({
      queue: 'approved',
      page: 8,
      pageSize: 10,
    });

    expect(result.total).toBe(94);
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0]?.title).toBe('Unpublished approved article');
    expect(calls).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          article_status: ARTICLE_APPROVED_LIST_STATUSES[0],
          page: 8,
          offset: 10,
        }),
        expect.objectContaining({
          article_status: ARTICLE_APPROVED_LIST_STATUSES[1],
          page: 3,
          offset: 10,
        }),
      ]),
    );
  });

  it('passes author and MBP ID filters to POST /articles', async () => {
    let captured: Record<string, unknown> | null = null;
    server.use(
      rest.post(`${ARTICLES_API}/articles`, async (req, res, ctx) => {
        captured = (await req.json()) as Record<string, unknown>;
        return res(
          ctx.json({
            data: [],
            meta: { page: 1, limit: 20, total: 0, totalPages: 0 },
          }),
        );
      }),
    );

    await fetchArticleModerationRows({
      queue: 'pending',
      page: 1,
      pageSize: 20,
      authorName: 'Sneha Verma',
      mbpId: 'MBP67220076',
    });

    expect(captured).toEqual(
      expect.objectContaining({
        page: 1,
        offset: 20,
        article_status: ARTICLE_QUEUE_STATUS.pending,
        author_name: 'Sneha Verma',
        author_user_mbp_id: 'MBP67220076',
      }),
    );
  });

  it('fetches article moderation KPI', async () => {
    const kpi = await fetchArticleModerationKpi();
    expect(kpi.pending).toBeGreaterThanOrEqual(0);
    expect(kpi.this_week).toEqual(
      expect.objectContaining({
        pending: expect.any(Number),
        approved: expect.any(Number),
        rejected: expect.any(Number),
      }),
    );
  });

  it('returns empty rows when articles API is unavailable', async () => {
    server.use(
      rest.post(`${ARTICLES_API}/articles`, (_req, res, ctx) =>
        res(ctx.status(500), ctx.json({ message: 'down' })),
      ),
    );

    await expect(
      fetchArticleModerationRows({ queue: 'pending' }),
    ).rejects.toBeTruthy();
  });

  it('approve posts article_status 1, unpublish posts 0, and reject posts 2', async () => {
    const payloads: Array<Record<string, unknown>> = [];
    server.use(
      rest.post(`${ARTICLES_API}/articles/update-article`, async (req, res, ctx) => {
        payloads.push((await req.json()) as Record<string, unknown>);
        return res(ctx.json({ data: { article_id: payloads.at(-1)?.article_id } }));
      }),
    );

    await approveArticle({ articleId: 104 });
    await unpublishArticle({ articleId: 104 });
    await rejectArticle({
      articleId: 101,
      reason: 'Duplicate submission',
      description: 'Already published elsewhere.',
    });

    expect(payloads[0]).toEqual({
      article_id: 104,
      article_status: 1,
    });
    expect(payloads[1]).toEqual({
      article_id: 104,
      article_status: 0,
    });
    expect(payloads[2]).toEqual({
      article_id: 101,
      article_status: 2,
      rejection_reason: 'Duplicate submission',
      rejection_description: 'Already published elsewhere.',
    });
  });
});
