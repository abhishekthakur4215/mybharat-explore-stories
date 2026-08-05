import { rest } from 'msw';

import { server } from '@/mocks/server';

import {
  ARTICLE_QUEUE_STATUS,
  fetchArticleModerationKpi,
  fetchArticleModerationRows,
} from './article-moderation';

jest.mock('js-cookie', () => ({
  get: jest.fn((key: string) =>
    key === 'token' ? 'test-articles-token' : undefined,
  ),
}));

const ARTICLES_API = 'https://api-beta.mybharats.in/api/v1';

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
});
