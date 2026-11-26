import { rest } from 'msw';

import { server } from '@/mocks/server';
import {
  changeReelModerationStatus,
  fetchReelModerationPage,
} from '@/lib/api/reel-moderation';

jest.mock('js-cookie', () => ({
  get: jest.fn((key: string) =>
    key === 'token' ? 'test-reels-token' : undefined,
  ),
}));

jest.mock('@/lib/env', () => ({
  ...jest.requireActual('@/lib/env'),
  TENANT_ID: 'MYB0001',
}));

const REELS_API = 'https://stories.test/api';

describe('reel-moderation', () => {
  const previousBase = process.env.NEXT_PUBLIC_STORIES_API_BASE_URL;

  beforeEach(() => {
    process.env.NEXT_PUBLIC_STORIES_API_BASE_URL = REELS_API;
  });

  afterEach(() => {
    if (previousBase === undefined) {
      delete process.env.NEXT_PUBLIC_STORIES_API_BASE_URL;
    } else {
      process.env.NEXT_PUBLIC_STORIES_API_BASE_URL = previousBase;
    }
  });

  it('fetchReelModerationPage filters PENDING rows and paginates client-side', async () => {
    server.use(
      rest.post(`${REELS_API}/stories/v1/fetch-reels`, (_req, res, ctx) =>
        res(
          ctx.json({
            status_code: 200,
            data: {
              total: 3,
              reels: [
                { id: '1', title: 'Pending one', status: 'PENDING' },
                { id: '2', title: 'Published', status: 'PUBLISHED' },
                { id: '3', title: 'Pending two', status: 'PENDING' },
              ],
            },
          }),
        ),
      ),
    );

    const page = await fetchReelModerationPage('pending', {
      page: 1,
      pageSize: 10,
    });

    expect(page.total).toBe(2);
    expect(page.rows.map((row) => row.sourceId)).toEqual(['1', '3']);
    expect(page.rows[0]).toMatchObject({
      contentType: 'reel',
      statusDisplay: 'Pending',
      reviewHref: '/review-submission/reel/1',
    });
  });

  it('changeReelModerationStatus POSTs update-reel with status', async () => {
    let body: Record<string, unknown> = {};
    server.use(
      rest.post(`${REELS_API}/stories/v1/update-reel`, async (req, res, ctx) => {
        body = (await req.json()) as Record<string, unknown>;
        return res(
          ctx.json({ status_code: 200, message: 'Reel updated successfully' }),
        );
      }),
    );

    const message = await changeReelModerationStatus({
      id: '42',
      status: 'PUBLISHED',
    });

    expect(message).toBe('Reel updated successfully');
    expect(body).toMatchObject({ id: '42', status: 'PUBLISHED' });
  });

  it('changeReelModerationStatus can reject with REJECTED', async () => {
    let body: Record<string, unknown> = {};
    server.use(
      rest.post(`${REELS_API}/stories/v1/update-reel`, async (req, res, ctx) => {
        body = (await req.json()) as Record<string, unknown>;
        return res(ctx.json({ status_code: 200, message: 'Rejected' }));
      }),
    );

    await changeReelModerationStatus({ id: '7', status: 'REJECTED' });
    expect(body).toMatchObject({ id: '7', status: 'REJECTED' });
  });
});
