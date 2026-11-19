import { rest } from 'msw';
import { server } from '@/mocks/server';
import { fetchReelCategories, postReel } from './reels';

jest.mock('js-cookie', () => ({
  get: jest.fn((key: string) =>
    key === 'token' ? 'test-reels-token' : undefined,
  ),
}));

jest.mock('@/lib/env', () => ({
  ...jest.requireActual('@/lib/env'),
  TENANT_ID: 'MYB0001',
}));
const REELS_API = 'https://stories.test/api/stories/v1';

describe('reels API client', () => {
  const previousBase = process.env.NEXT_PUBLIC_REELS_API_BASE_URL;

  beforeEach(() => {
    process.env.NEXT_PUBLIC_REELS_API_BASE_URL = REELS_API;
  });

  afterEach(() => {
    if (previousBase === undefined) {
      delete process.env.NEXT_PUBLIC_REELS_API_BASE_URL;
    } else {
      process.env.NEXT_PUBLIC_REELS_API_BASE_URL = previousBase;
    }
  });

  it('fetches categories with bearer token and tenant header', async () => {
    let headers: Record<string, string> = {};
    server.use(
      rest.post(`${REELS_API}/fetch-reel-categories`, (req, res, ctx) => {
        headers = {
          authorization: req.headers.get('authorization') ?? '',
          token: req.headers.get('token') ?? '',
          tenant: req.headers.get('x-tenant-id') ?? '',
        };
        return res(
          ctx.json({
            status_code: 200,
            data: {
              categories: [
                { id: 2, name: 'Education', slug: 'education' },
                { id: 'bad', name: 'Ignored' },
              ],
            },
            message: 'Reel categories fetched successfully',
          }),
        );
      }),
    );
    const categories = await fetchReelCategories();
    expect(categories).toEqual([{ id: 2, name: 'Education', slug: 'education' }]);
    expect(headers.authorization).toBe('Bearer test-reels-token');
    expect(headers.token).toBe('test-reels-token');
    expect(headers.tenant).toBe('MYB0001');
  });

  it('posts category_ids instead of category_name and tags', async () => {
    let body: Record<string, unknown> = {};
    server.use(
      rest.post(`${REELS_API}/post-reel`, async (req, res, ctx) => {
        body = (await req.json()) as Record<string, unknown>;
        return res(
          ctx.json({ status_code: 200, message: 'Reel posted successfully' }),
        );
      }),
    );
    const message = await postReel({
      title: 'My reel',
      status: 'PUBLISHED',
      category_ids: [1, 3],
    });
    expect(message).toBe('Reel posted successfully');
    expect(body).toMatchObject({ category_ids: [1, 3], status: 'PUBLISHED' });
    expect(body).not.toHaveProperty('category_name');
    expect(body).not.toHaveProperty('tags');
  });

  it('surfaces the backend message on errors', async () => {
    server.use(
      rest.post(`${REELS_API}/post-reel`, (_req, res, ctx) =>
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

  it('fails clearly when the reels base URL is not configured', async () => {
    delete process.env.NEXT_PUBLIC_REELS_API_BASE_URL;
    await expect(fetchReelCategories()).rejects.toMatchObject({
      message: expect.stringMatching(/NEXT_PUBLIC_REELS_API_BASE_URL/),
    });
  });
});
