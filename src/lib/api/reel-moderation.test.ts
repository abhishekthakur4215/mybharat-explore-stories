import { rest } from 'msw';

import { server } from '@/mocks/server';
import {
  changeReelModerationStatus,
  fetchReelModerationKpi,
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

  it('approved queue includes UNPUBLISHED reels so they can be re-published', async () => {
    server.use(
      rest.post(`${REELS_API}/stories/v1/fetch-reels`, (_req, res, ctx) =>
        res(
          ctx.json({
            status_code: 200,
            data: {
              total: 3,
              reels: [
                { id: '1', title: 'Live', status: 'PUBLISHED' },
                { id: '2', title: 'Taken down', status: 'UNPUBLISHED' },
                { id: '3', title: 'Waiting', status: 'PENDING' },
              ],
            },
          }),
        ),
      ),
    );

    const page = await fetchReelModerationPage('approved');

    expect(page.rows.map((row) => row.sourceId)).toEqual(['1', '2']);
    expect(page.rows[1]).toMatchObject({
      statusDisplay: 'Unpublished',
      published: false,
      queue: 'approved',
    });
  });

  it('changeReelModerationStatus can unpublish with UNPUBLISHED', async () => {
    let body: Record<string, unknown> = {};
    server.use(
      rest.post(`${REELS_API}/stories/v1/update-reel`, async (req, res, ctx) => {
        body = (await req.json()) as Record<string, unknown>;
        return res(ctx.json({ status_code: 200, message: 'Unpublished' }));
      }),
    );

    await changeReelModerationStatus({ id: '9', status: 'UNPUBLISHED' });
    expect(body).toMatchObject({ id: '9', status: 'UNPUBLISHED' });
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

  it('fetchReelModerationKpi POSTs fetch-reel-kpi with tenant + bearer and maps counts', async () => {
    let headers: Record<string, string | null> = {};
    let body: unknown;
    server.use(
      rest.post(`${REELS_API}/stories/v1/fetch-reel-kpi`, async (req, res, ctx) => {
        headers = {
          tenant: req.headers.get('x-tenant-id'),
          auth: req.headers.get('authorization'),
        };
        body = await req.json();
        return res(
          ctx.json({
            status_code: 200,
            data: {
              pending: 3,
              approved: '12',
              rejected: 1,
              this_week: { pending: 2, approved: 4, rejected: 0 },
            },
          }),
        );
      }),
    );

    const kpi = await fetchReelModerationKpi();

    expect(headers).toEqual({
      tenant: 'MYB0001',
      auth: 'Bearer test-reels-token',
    });
    expect(body).toEqual({});
    expect(kpi).toEqual({
      pending: 3,
      approved: 12,
      rejected: 1,
      this_week: { pending: 2, approved: 4, rejected: 0 },
    });
  });

  it('fetchReelModerationKpi throws the backend message on a non-200 envelope', async () => {
    server.use(
      rest.post(`${REELS_API}/stories/v1/fetch-reel-kpi`, (_req, res, ctx) =>
        res(ctx.json({ status_code: 500, message: 'KPI unavailable' })),
      ),
    );

    await expect(fetchReelModerationKpi()).rejects.toThrow('KPI unavailable');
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
