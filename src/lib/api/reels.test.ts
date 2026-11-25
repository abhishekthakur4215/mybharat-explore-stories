import { rest } from 'msw';
import { server } from '@/mocks/server';
import {
  fetchReel,
  fetchReelCategories,
  fetchReels,
  postReel,
  updateReel,
} from './reels';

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

  it('posts the blog category name and tags with bearer token and tenant header', async () => {
    let headers: Record<string, string> = {};
    let body: Record<string, unknown> = {};
    server.use(
      rest.post(`${REELS_API}/stories/v1/post-reel`, async (req, res, ctx) => {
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
      rest.post(`${REELS_API}/stories/v1/post-reel`, (_req, res, ctx) =>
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
