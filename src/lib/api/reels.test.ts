import { rest } from 'msw';
import { server } from '@/mocks/server';
import { postReel } from './reels';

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
});
