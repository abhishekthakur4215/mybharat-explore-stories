import { rest } from 'msw';

import { server } from '@/mocks/server';

import {
  createFeatured,
  deleteFeatured,
  getFeaturedErrorMessage,
  listFeatured,
  reorderFeatured,
  toggleFeatured,
  updateFeatured,
} from './featured';

jest.mock('js-cookie', () => ({
  get: jest.fn((key: string) =>
    key === 'token' ? 'test-featured-token' : undefined,
  ),
}));

const FEATURED_API = 'https://api-beta.mybharats.in/api';
const FEATURED_V1 = `${FEATURED_API}/success-stories/v1`;

describe('featured API client', () => {
  it('lists featured placements from the backend status_code envelope', async () => {
    const items = await listFeatured({
      content_type: 'blog',
      featured: true,
      limit: 3,
    });
    expect(items.length).toBeGreaterThan(0);
    expect(items[0]?.content_type).toBe('blog');
  });

  it('creates, updates, toggles, reorders, and deletes', async () => {
    const created = await createFeatured({
      content_type: 'blog',
      content_id: 101,
      category: 'youth',
      from_date: '2026-07-20',
      to_date: '2026-08-20',
      featured_by: '42',
    });
    expect(created.id).toBe(99);

    const updated = await updateFeatured(1, {
      position: 2,
      featured_by: '42',
    });
    expect(updated.position).toBe(2);

    const toggled = await toggleFeatured({
      id: 1,
      featured: false,
      featured_by: '42',
    });
    expect(toggled.featured).toBe(false);

    const reordered = await reorderFeatured({
      category: 'youth',
      ordered_ids: [2, 1],
      featured_by: '42',
    });
    expect(reordered.map((item) => item.id)).toEqual([2, 1]);

    await expect(
      deleteFeatured({
        id: 1,
        content_type: 'blog',
        content_id: 101,
        category: 'youth',
      }),
    ).resolves.toBeNull();
  });

  it('requires auth token for mutations', async () => {
    const cookies = jest.requireMock('js-cookie') as {
      get: jest.Mock;
    };
    cookies.get.mockReturnValueOnce(undefined);
    const previousToken = process.env.NEXT_PUBLIC_FEATURED_API_TOKEN;
    delete process.env.NEXT_PUBLIC_FEATURED_API_TOKEN;

    try {
      await expect(
        createFeatured({
          content_type: 'blog',
          content_id: 101,
          category: 'youth',
          from_date: '2026-07-20',
          to_date: '2026-08-20',
        }),
      ).rejects.toMatchObject({
        status: 401,
        message: expect.stringMatching(/token is missing/i),
      });
    } finally {
      if (previousToken === undefined) {
        delete process.env.NEXT_PUBLIC_FEATURED_API_TOKEN;
      } else {
        process.env.NEXT_PUBLIC_FEATURED_API_TOKEN = previousToken;
      }
    }
  });

  it('throws with error_code on business rule failures', async () => {
    server.use(
      rest.post(`${FEATURED_V1}/post-featured`, (_req, res, ctx) =>
        res(
          ctx.status(422),
          ctx.json({
            status_code: 422,
            message: 'Limit exceeded',
            data: {
              error_code: 'FEATURED_LIMIT_EXCEEDED',
            },
          }),
        ),
      ),
    );

    await expect(
      createFeatured({
        content_type: 'blog',
        content_id: 101,
        category: 'youth',
        from_date: '2026-07-20',
        to_date: '2026-08-20',
      }),
    ).rejects.toMatchObject({
      error_code: 'FEATURED_LIMIT_EXCEEDED',
      status: 422,
      message: getFeaturedErrorMessage('FEATURED_LIMIT_EXCEEDED'),
    });
  });

  it('unwraps paginated list payloads', async () => {
    server.use(
      rest.post(`${FEATURED_V1}/fetch-featured`, (_req, res, ctx) =>
        res(
          ctx.json({
            status_code: 200,
            message: 'Featured content retrieved successfully',
            data: {
              items: [
                {
                  id: 7,
                  content_type: 'blog',
                  content_id: 101,
                  category: 'youth',
                  position: 1,
                  featured: true,
                  from_date: '2026-07-20',
                  to_date: '2026-08-20',
                  posted_by: '7',
                  featured_by: '7',
                  approved_at: '2026-07-20 10:00:00',
                  created_at: '2026-07-20T00:00:00Z',
                  updated_at: '2026-07-20T00:00:00Z',
                },
              ],
              current_page: 1,
              per_page: 15,
              total: 1,
              last_page: 1,
            },
          }),
        ),
      ),
    );

    const items = await listFeatured({ per_page: 15 });
    expect(items).toHaveLength(1);
    expect(items[0]?.id).toBe(7);
  });
});
