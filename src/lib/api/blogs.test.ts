import { rest } from 'msw';

import { sampleBlogItem } from '@/fixtures/blog';
import { encodeBlogIdParam } from '@/lib/id-crypto';
import { errorHandlers } from '@/mocks/handlers';
import { server } from '@/mocks/server';

import {
  fetchBlogListing,
  getAllStoryDetailIds,
  getBlogById,
  getBlogStoryCards,
  getPublishedBlogs,
  getStoryDetailContent,
} from './blogs';

describe('blogs API', () => {
  it('fetches listing and filters published blogs', async () => {
    const listing = await fetchBlogListing();
    expect(listing.blogs.length).toBeGreaterThan(0);

    const published = await getPublishedBlogs();
    expect(published.every((item) => item.blog_status === 1)).toBe(true);
    expect(published.some((item) => item.blog_id === sampleBlogItem.blog_id)).toBe(
      true,
    );
  });

  it('returns a blog by id or null', async () => {
    await expect(getBlogById(String(sampleBlogItem.blog_id))).resolves.toMatchObject(
      { blog_id: sampleBlogItem.blog_id },
    );
    await expect(getBlogById('missing')).resolves.toBeNull();
  });

  it('maps story cards and swallows listing errors', async () => {
    const cards = await getBlogStoryCards();
    expect(cards.some((card) => card.id === String(sampleBlogItem.blog_id))).toBe(
      true,
    );

    server.use(errorHandlers.serverError);
    await expect(getBlogStoryCards()).resolves.toEqual([]);
  });

  it('throws on non-ok listing response', async () => {
    server.use(errorHandlers.notFound);
    await expect(fetchBlogListing()).rejects.toThrow(/status 404/);
  });

  it('returns empty listing path for getBlogStoryCards', async () => {
    server.use(errorHandlers.empty);
    await expect(getBlogStoryCards()).resolves.toEqual([]);
  });

  it('loads story detail from API when not static', async () => {
    const detail = await getStoryDetailContent(String(sampleBlogItem.blog_id));
    expect(detail?.title).toContain('Learning');

    const encoded = encodeBlogIdParam(sampleBlogItem.blog_id);
    const encodedDetail = await getStoryDetailContent(encoded);
    expect(encodedDetail?.title).toContain('Learning');
  });

  it('returns null detail when blog missing after error-free empty list', async () => {
    server.use(errorHandlers.empty);
    await expect(getStoryDetailContent('99999')).resolves.toBeNull();
  });

  it('collects story detail ids including encoded API blogs', async () => {
    const ids = await getAllStoryDetailIds();
    expect(ids).toContain(encodeBlogIdParam(sampleBlogItem.blog_id));
  });

  it('falls back to static ids when listing fails', async () => {
    server.use(errorHandlers.networkError);
    const ids = await getAllStoryDetailIds();
    expect(Array.isArray(ids)).toBe(true);
  });

  it('returns null story detail when listing and search API fail', async () => {
    server.use(
      rest.get(
        'https://cdn.test/blogs/wp-content/uploads/blog_listing.json',
        (_req, res) => res.networkError('down'),
      ),
      rest.post('https://search-api.test/blogs', (_req, res) =>
        res.networkError('down'),
      ),
    );
    await expect(
      getStoryDetailContent(String(sampleBlogItem.blog_id)),
    ).resolves.toBeNull();
  });

  it('loads story detail from search API when CDN listing is down', async () => {
    server.use(
      rest.get(
        'https://cdn.test/blogs/wp-content/uploads/blog_listing.json',
        (_req, res) => res.networkError('down'),
      ),
    );
    const detail = await getStoryDetailContent(
      encodeBlogIdParam(sampleBlogItem.blog_id),
    );
    expect(detail?.title).toContain('Learning');
  });

  it('prefers search API over CDN listing for story detail', async () => {
    const searchTitle = 'Search API detail title';
    server.use(
      rest.post('https://search-api.test/blogs', async (req, res, ctx) => {
        const body = (await req.json()) as { filters?: { id?: number } };
        if (body.filters?.id !== sampleBlogItem.blog_id) {
          return res(ctx.json({ total: 0, records: [] }));
        }
        return res(
          ctx.json({
            statusCode: 201,
            total: 1,
            records: [
              {
                _source: {
                  ...sampleBlogItem,
                  blog_title: searchTitle,
                },
              },
            ],
          }),
        );
      }),
    );

    const detail = await getStoryDetailContent(
      encodeBlogIdParam(sampleBlogItem.blog_id),
    );
    expect(detail?.title).toBe(searchTitle);
  });
});
