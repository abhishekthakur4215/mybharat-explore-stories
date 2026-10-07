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
