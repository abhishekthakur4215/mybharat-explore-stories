import { rest } from 'msw';
import { server } from '@/mocks/server';
<<<<<<< Updated upstream
import {
  createReel,
  fetchReel,
  fetchReelCategories,
  fetchReelEngagement,
  fetchReels,
  likeReel,
  postReel,
  recordReelView,
  unlikeReel,
  updateReel,
} from './reels';
=======
import { postReel } from './reels';
>>>>>>> Stashed changes

jest.mock('js-cookie', () => ({
  get: jest.fn((key: string) =>
    key === 'token' ? 'test-reels-token' : undefined,
  ),
}));

jest.mock('@/lib/env', () => ({
  ...jest.requireActual('@/lib/env'),
  TENANT_ID: 'MYB0001',
}));

<<<<<<< Updated upstream
const REELS_API = 'https://stories.test/api';
=======
const REELS_API = 'https://stories.test/api/stories/v1';
>>>>>>> Stashed changes

describe('reels API client', () => {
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

<<<<<<< Updated upstream
  describe('engagement', () => {
    const calls: Array<{
      path: string;
      body: unknown;
      tenant: string | null;
      auth: string | null;
    }> = [];

    beforeEach(() => {
      calls.length = 0;
      const handler =
        (path: string, data: Record<string, unknown>) =>
        async (
          req: Parameters<Parameters<typeof rest.post>[1]>[0],
          res: Parameters<Parameters<typeof rest.post>[1]>[1],
          ctx: Parameters<Parameters<typeof rest.post>[1]>[2],
        ) => {
          calls.push({
            path,
            body: await req.json(),
            tenant: req.headers.get('x-tenant-id'),
            auth: req.headers.get('authorization'),
          });
          return res(ctx.json({ status_code: 200, data }));
        };
      server.use(
        rest.post(
          `${REELS_API}/stories/v1/record-reel-view`,
          handler('record-reel-view', { reel_id: 'r9', view_count: '11' }),
        ),
        rest.post(
          `${REELS_API}/stories/v1/like-reel`,
          handler('like-reel', { like_count: 3 }),
        ),
        rest.post(
          `${REELS_API}/stories/v1/unlike-reel`,
          handler('unlike-reel', { like_count: 2 }),
        ),
        rest.post(
          `${REELS_API}/stories/v1/fetch-reel-engagement`,
          handler('fetch-reel-engagement', {
            reel_id: 'r9',
            view_count: 11,
            like_count: 3,
            liked_by_me: true,
          }),
        ),
      );
    });

    it('sends reel_id with tenant + bearer to all four endpoints', async () => {
      await recordReelView('r9');
      await likeReel('r9');
      await unlikeReel('r9');
      await fetchReelEngagement('r9');

      expect(calls.map((c) => c.path)).toEqual([
        'record-reel-view',
        'like-reel',
        'unlike-reel',
        'fetch-reel-engagement',
      ]);
      for (const call of calls) {
        expect(call.body).toEqual({ reel_id: 'r9' });
        expect(call.tenant).toBe('MYB0001');
        expect(call.auth).toBe('Bearer test-reels-token');
      }
    });

    it('normalizes counts and liked state', async () => {
      await expect(recordReelView('r9')).resolves.toEqual({
        reel_id: 'r9',
        view_count: 11,
      });
      await expect(likeReel('r9')).resolves.toEqual({
        reel_id: 'r9',
        like_count: 3,
        liked_by_me: true,
      });
      await expect(unlikeReel('r9')).resolves.toEqual({
        reel_id: 'r9',
        like_count: 2,
        liked_by_me: false,
      });
      await expect(fetchReelEngagement('r9')).resolves.toEqual({
        reel_id: 'r9',
        view_count: 11,
        like_count: 3,
        liked_by_me: true,
      });
    });

    it('rejects an empty reel id without calling the API', async () => {
      await expect(likeReel('  ')).rejects.toThrow('Reel id is required.');
      expect(calls).toHaveLength(0);
    });
  });

=======
>>>>>>> Stashed changes
  it('posts the blog category name and tags with bearer token and tenant header', async () => {
    let headers: Record<string, string> = {};
    let body: Record<string, unknown> = {};
    server.use(
<<<<<<< Updated upstream
      rest.post(`${REELS_API}/stories/v1/post-reel`, async (req, res, ctx) => {
=======
      rest.post(`${REELS_API}/post-reel`, async (req, res, ctx) => {
>>>>>>> Stashed changes
        headers = {
          authorization: req.headers.get('authorization') ?? '',
          token: req.headers.get('token') ?? '',
          tenant: req.headers.get('x-tenant-id') ?? '',
        };
        body = (await req.json()) as Record<string, unknown>;
        return res(
          ctx.json({ status_code: 200, message: 'Reel posted successfully' }),
        );
      }),
    );
    const message = await postReel({
      title: 'My reel',
      status: 'PUBLISHED',
      category_name: 'Volunteering',
      tags: ['Seva', 'Camp'],
    });
    expect(message).toBe('Reel posted successfully');
    expect(body).toMatchObject({
      status: 'PUBLISHED',
      category_name: 'Volunteering',
      tags: ['Seva', 'Camp'],
    });
    expect(body).not.toHaveProperty('category_ids');
    expect(headers.authorization).toBe('Bearer test-reels-token');
    expect(headers.token).toBe('test-reels-token');
    expect(headers.tenant).toBe('MYB0001');
  });

  it('createReel returns the new reel id from data.id', async () => {
    server.use(
      rest.post(`${REELS_API}/stories/v1/post-reel`, (_req, res, ctx) =>
        res(
          ctx.json({
            status_code: 200,
            data: { id: 123, status: 'DRAFT' },
            message: 'Reel saved as draft successfully',
          }),
        ),
      ),
    );
    await expect(createReel({ title: 'x', status: 'DRAFT' })).resolves.toEqual({
      message: 'Reel saved as draft successfully',
      id: '123',
    });
  });
  it('surfaces the backend message on errors', async () => {
    server.use(
      rest.post(`${REELS_API}/stories/v1/post-reel`, (_req, res, ctx) =>
        res(
          ctx.status(403),
          ctx.json({ status_code: 403, message: 'Insufficient permissions' }),
        ),
      ),
    );
    await expect(postReel({ title: 'x' })).rejects.toMatchObject({
      status: 403,
      apiMessage: 'Insufficient permissions',
    });
  });

  it('shows the backend publish-validation message (422)', async () => {
    server.use(
<<<<<<< Updated upstream
      rest.post(`${REELS_API}/stories/v1/post-reel`, (_req, res, ctx) =>
=======
      rest.post(`${REELS_API}/post-reel`, (_req, res, ctx) =>
>>>>>>> Stashed changes
        res(
          ctx.status(422),
          ctx.json({
            status_code: 422,
            message: 'Cannot publish: missing tags',
          }),
        ),
      ),
    );
    await expect(
      postReel({ title: 'x', status: 'PUBLISHED', category_name: 'Volunteering' }),
    ).rejects.toMatchObject({
      status: 422,
      apiMessage: 'Cannot publish: missing tags',
<<<<<<< Updated upstream
=======
    });
  });

  it('fails clearly when the reels base URL is not configured', async () => {
    delete process.env.NEXT_PUBLIC_REELS_API_BASE_URL;
    await expect(postReel({ title: 'x' })).rejects.toMatchObject({
      message: expect.stringMatching(/NEXT_PUBLIC_REELS_API_BASE_URL/),
>>>>>>> Stashed changes
    });
  });

  it('fails clearly when the reels base URL is not configured', async () => {
    delete process.env.NEXT_PUBLIC_STORIES_API_BASE_URL;
    await expect(postReel({ title: 'x' })).rejects.toMatchObject({
      message: expect.stringMatching(/NEXT_PUBLIC_STORIES_API_BASE_URL/),
    });
  });

  it('fetchReels POSTs page/offset and parses data.reels + total', async () => {
    let body: Record<string, unknown> = {};
    server.use(
      rest.post(`${REELS_API}/stories/v1/fetch-reels`, async (req, res, ctx) => {
        body = (await req.json()) as Record<string, unknown>;
        return res(
          ctx.json({
            status_code: 200,
            data: {
              reels: [
                {
                  id: 'reel-1',
                  title: 'First reel',
                  status: 'PUBLISHED',
                  category_name: 'Volunteering',
                  view_count: 12,
                  like_count: 3,
                },
              ],
              total: 1,
            },
          }),
        );
      }),
    );

    const result = await fetchReels({ page: 1, offset: 10 });
    expect(body).toEqual({ page: 1, offset: 10 });
    expect(result.total).toBe(1);
    expect(result.items).toHaveLength(1);
    expect(result.items[0]).toMatchObject({
      id: 'reel-1',
      title: 'First reel',
      status: 'PUBLISHED',
    });
  });

  it('fetchReels accepts data.items when reels key is absent', async () => {
    server.use(
      rest.post(`${REELS_API}/stories/v1/fetch-reels`, (_req, res, ctx) =>
        res(
          ctx.json({
            status_code: 200,
            data: {
              items: [{ id: 'r2', title: 'Alt' }],
              total_count: 5,
            },
          }),
        ),
      ),
    );
    const result = await fetchReels({ page: 2, offset: 5 });
    expect(result.page).toBe(2);
    expect(result.offset).toBe(5);
    expect(result.total).toBe(5);
    expect(result.items[0]?.id).toBe('r2');
  });

  it('fetchReels coerces numeric ids and only sends page/offset', async () => {
    let body: Record<string, unknown> = {};
    server.use(
      rest.post(`${REELS_API}/stories/v1/fetch-reels`, async (req, res, ctx) => {
        body = (await req.json()) as Record<string, unknown>;
        return res(
          ctx.json({
            status_code: 200,
            data: {
              reels: [{ id: 42, title: 'Numeric id', status: 'PENDING' }],
              total: 1,
            },
          }),
        );
      }),
    );
    const result = await fetchReels({ page: 1, offset: 10 });
    expect(body).toEqual({ page: 1, offset: 10 });
    expect(result.items[0]?.id).toBe('42');
  });

  it('fetchReels sends de-duplicated statuses when given', async () => {
    let body: Record<string, unknown> = {};
    server.use(
      rest.post(`${REELS_API}/stories/v1/fetch-reels`, async (req, res, ctx) => {
        body = (await req.json()) as Record<string, unknown>;
        return res(ctx.json({ status_code: 200, data: { reels: [], total: 0 } }));
      }),
    );

    await fetchReels({
      page: 1,
      offset: 10,
      statuses: ['PENDING', 'SCHEDULED', 'PENDING'],
    });

    expect(body).toEqual({
      page: 1,
      offset: 10,
      statuses: ['PENDING', 'SCHEDULED'],
    });
  });

  it('fetchReels omits statuses when the list is empty', async () => {
    let body: Record<string, unknown> = {};
    server.use(
      rest.post(`${REELS_API}/stories/v1/fetch-reels`, async (req, res, ctx) => {
        body = (await req.json()) as Record<string, unknown>;
        return res(ctx.json({ status_code: 200, data: { reels: [], total: 0 } }));
      }),
    );

    await fetchReels({ page: 1, offset: 10, statuses: [] });

    expect(body).toEqual({ page: 1, offset: 10 });
  });

  it('fetchReel POSTs id and returns one reel', async () => {
    let body: Record<string, unknown> = {};
    server.use(
      rest.post(`${REELS_API}/stories/v1/fetch-reel`, async (req, res, ctx) => {
        body = (await req.json()) as Record<string, unknown>;
        return res(
          ctx.json({
            status_code: 200,
            data: { id: '1', title: 'One reel', status: 'DRAFT' },
          }),
        );
      }),
    );
    const reel = await fetchReel('1');
    expect(body).toEqual({ id: '1' });
    expect(reel).toMatchObject({ id: '1', title: 'One reel' });
  });

  it('fetchReelCategories parses data.categories', async () => {
    server.use(
      rest.post(
        `${REELS_API}/stories/v1/fetch-reel-categories`,
        (_req, res, ctx) =>
          res(
            ctx.json({
              status_code: 200,
              data: {
                categories: [
                  { id: 1, name: 'Volunteering', slug: 'volunteering' },
                  { id: 2, name: 'Sports' },
                ],
              },
            }),
          ),
      ),
    );
    const categories = await fetchReelCategories();
    expect(categories).toEqual([
      { id: 1, name: 'Volunteering', slug: 'volunteering' },
      { id: 2, name: 'Sports' },
    ]);
  });

  it('updateReel POSTs id + fields', async () => {
    let body: Record<string, unknown> = {};
    server.use(
      rest.post(`${REELS_API}/stories/v1/update-reel`, async (req, res, ctx) => {
        body = (await req.json()) as Record<string, unknown>;
        return res(
          ctx.json({ status_code: 200, message: 'Reel updated successfully' }),
        );
      }),
    );
    const message = await updateReel({ id: '1', title: 'Updated title' });
    expect(message).toBe('Reel updated successfully');
    expect(body).toMatchObject({ id: '1', title: 'Updated title' });
  });
});
