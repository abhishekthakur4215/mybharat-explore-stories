import { rest } from 'msw';

import { sampleBlogItem } from '@/fixtures/blog';
import { encodeBlogIdParam } from '@/lib/id-crypto';
import { server } from '@/mocks/server';

import { fetchStoryDetailInBrowser } from './blogs-browser';

describe('blogs-browser API', () => {
  it('loads story detail from the same-origin browser proxy', async () => {
    let requestedId: number | undefined;
    server.use(
      rest.post('*/api/blogs/fetch-blog-detail', async (req, res, ctx) => {
        const body = (await req.json()) as { blog_id?: number };
        requestedId = body.blog_id;
        return res(ctx.json({ blog: sampleBlogItem }));
      }),
    );

    const detail = await fetchStoryDetailInBrowser(
      encodeBlogIdParam(sampleBlogItem.blog_id),
    );
    expect(requestedId).toBe(sampleBlogItem.blog_id);
    expect(detail?.title).toContain('Learning');
  });

  it('falls back to CDN listing when search API returns nothing', async () => {
    server.use(
      rest.post('*/api/blogs/fetch-blog-detail', (_req, res, ctx) =>
        res(ctx.json({ total: 0, records: [] })),
      ),
    );

    const detail = await fetchStoryDetailInBrowser(
      encodeBlogIdParam(sampleBlogItem.blog_id),
    );
    expect(detail?.title).toContain('Learning');
  });

  it('returns null when blog is missing', async () => {
    server.use(
      rest.post('*/api/blogs/fetch-blog-detail', (_req, res, ctx) =>
        res(ctx.json({ total: 0, records: [] })),
      ),
      rest.get(
        'https://cdn.test/blogs/wp-content/uploads/blog_listing.json',
        (_req, res, ctx) => res(ctx.json({ blogs: [], total: 0 })),
      ),
    );

    await expect(fetchStoryDetailInBrowser('99999')).resolves.toBeNull();
  });
});
