import Cookies from 'js-cookie';
import { rest } from 'msw';

import { sampleBlogItem, samplePendingBlogItem } from '@/fixtures/blog';
import { encodeBlogIdParam } from '@/lib/id-crypto';
import { errorHandlers } from '@/mocks/handlers';
import { server } from '@/mocks/server';

import {
  fetchBlogListing,
  fetchBlogStoryCardsInBrowser,
  fetchStoryDetailFromManagementInBrowser,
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

  it('fetches blog story cards in the browser', async () => {
    const cards = await fetchBlogStoryCardsInBrowser();
    expect(cards.some((card) => card.id === String(sampleBlogItem.blog_id))).toBe(
      true,
    );

    server.use(errorHandlers.serverError);
    await expect(fetchBlogStoryCardsInBrowser()).resolves.toEqual([]);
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
    server.use(
      errorHandlers.empty,
      rest.post('https://wp.test/fetch-blog-details', (_req, res, ctx) =>
        res(ctx.json({ status_code: 404, message: 'Not found' })),
      ),
    );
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

  it('returns null story detail when listing, search API, and WP details fail', async () => {
    server.use(
      rest.get(
        'https://cdn.test/blogs/wp-content/uploads/blog_listing.json',
        (_req, res) => res.networkError('down'),
      ),
      rest.post('https://search-api.test/blogs', (_req, res) =>
        res.networkError('down'),
      ),
      rest.post('https://wp.test/fetch-blog-details', (_req, res, ctx) =>
        res(ctx.json({ status_code: 404, message: 'Not found' })),
      ),
    );
    await expect(
      getStoryDetailContent(String(sampleBlogItem.blog_id)),
    ).resolves.toBeNull();
  });

  it('loads story detail from fetch-blog-details when ELK and listing miss', async () => {
    Cookies.set('token', 'cookie-token');
    server.use(
      rest.get(
        'https://cdn.test/blogs/wp-content/uploads/blog_listing.json',
        (_req, res) => res.networkError('down'),
      ),
      rest.post('https://search-api.test/blogs', (_req, res) =>
        res.networkError('down'),
      ),
      rest.post('https://wp.test/fetch-blog-details', async (req, res, ctx) => {
        const body = (await req.json()) as { blog_id?: number };
        expect(body.blog_id).toBe(samplePendingBlogItem.blog_id);
        return res(
          ctx.json({
            status_code: 200,
            data: samplePendingBlogItem,
          }),
        );
      }),
    );

    const detail = await getStoryDetailContent(
      encodeBlogIdParam(samplePendingBlogItem.blog_id),
      { token: 'cookie-token' },
    );
    expect(detail?.title).toContain(samplePendingBlogItem.blog_title);
    Cookies.remove('token');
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

  it('loads My Stories detail via fetch-blog-details with blog_id payload', async () => {
    Cookies.set('token', 'cookie-token');
    let detailsBody: { blog_id?: number } | undefined;

    server.use(
      rest.post('https://wp.test/fetch-blog-details', async (req, res, ctx) => {
        detailsBody = (await req.json()) as { blog_id?: number };
        expect(req.headers.get('token')).toBe('cookie-token');
        return res(
          ctx.json({
            status_code: 200,
            data: samplePendingBlogItem,
          }),
        );
      }),
    );

    const detail = await fetchStoryDetailFromManagementInBrowser(
      encodeBlogIdParam(samplePendingBlogItem.blog_id),
    );

    expect(detailsBody).toEqual({ blog_id: samplePendingBlogItem.blog_id });
    expect(detail?.title).toContain(samplePendingBlogItem.blog_title);
    Cookies.remove('token');
  });

  it('returns null for My Stories detail when fetch-blog-details fails', async () => {
    Cookies.set('token', 'cookie-token');
    server.use(
      rest.post('https://wp.test/fetch-blog-details', (_req, res, ctx) =>
        res(
          ctx.json({
            status_code: 403,
            message: 'You are not allowed to view this blog',
          }),
        ),
      ),
    );

    await expect(
      fetchStoryDetailFromManagementInBrowser(
        String(samplePendingBlogItem.blog_id),
      ),
    ).resolves.toBeNull();
    Cookies.remove('token');
  });
});
