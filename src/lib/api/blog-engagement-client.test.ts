import Cookies from 'js-cookie';

import {
  addBlogLikeBrowser,
  getBlogEngagementBatchBrowser,
  getBlogEngagementBrowser,
  recordBlogViewBrowser,
  removeBlogLikeBrowser,
} from './blog-engagement-client';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('browser blog engagement client', () => {
  let fetchMock: jest.SpyInstance;

  beforeEach(() => {
    Cookies.set('token', 'browser-token');
    fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockRejectedValue(new Error('Unexpected fetch in test'));
    jest.spyOn(console, 'info').mockImplementation(() => undefined);
  });

  afterEach(() => {
    Cookies.remove('token');
    jest.restoreAllMocks();
  });

  it('normalizes IDs and sends authenticated like and unlike mutations', async () => {
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({ data: { blog_id: 17, like_count: 4, view_count: 12 } }),
      )
      .mockResolvedValueOnce(
        jsonResponse({ data: { blog_id: 17, like_count: 3, view_count: 12 } }),
      );

    await expect(addBlogLikeBrowser('17?ref=story')).resolves.toEqual({
      blog_id: 17,
      liked_by_me: true,
      like_count: 4,
      view_count: 12,
    });
    await expect(removeBlogLikeBrowser('17#details')).resolves.toEqual({
      blog_id: 17,
      liked_by_me: false,
      like_count: 3,
      view_count: 12,
    });

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining('/add-blog-like'),
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          Authorization: 'Bearer browser-token',
          token: 'browser-token',
        }),
        body: JSON.stringify({ blog_id: 17 }),
        cache: 'no-store',
      }),
    );
    expect(fetchMock.mock.calls[1]?.[1]).toEqual(
      expect.objectContaining({ body: JSON.stringify({ blog_id: 17 }) }),
    );
  });

  it('allows optional view and read requests without a cookie', async () => {
    Cookies.remove('token');
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ blog_id: 21, view_count: 8 }))
      .mockResolvedValueOnce(
        jsonResponse({
          blog_id: 21,
          view_count: 8.9,
          like_count: -1,
          liked_by_me: 1,
        }),
      );

    await expect(recordBlogViewBrowser(21)).resolves.toEqual({
      blog_id: 21,
      view_count: 8,
    });
    await expect(getBlogEngagementBrowser(21)).resolves.toEqual({
      blog_id: 21,
      view_count: 8,
      like_count: 0,
      liked_by_me: true,
    });

    expect(fetchMock.mock.calls[0]?.[1]).toEqual(
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer test-wp-token',
        }),
      }),
    );
  });

  it('deduplicates and truncates batch IDs and normalizes mixed response rows', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        items: [
          { blog_id: 1, view_count: 5, like_count: 2, liked_by_me: true },
          { blog_id: 2, views: 7, likes: 3, liked: false },
        ],
      }),
    );

    const result = await getBlogEngagementBatchBrowser([1, 1.8, 2, 0, -4]);

    expect([...result.entries()]).toEqual([
      [1, { blog_id: 1, view_count: 5, like_count: 2, liked_by_me: true }],
      [2, { blog_id: 2, view_count: 7, like_count: 3, liked_by_me: false }],
    ]);
    expect(JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body))).toEqual({
      blog_ids: [1, 2],
    });
  });

  it('returns an empty batch without making a request when no IDs are valid', async () => {
    await expect(getBlogEngagementBatchBrowser([0, -1, Number.NaN])).resolves.toEqual(
      new Map(),
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each(['', 'abc', '0', '-1', 'Infinity'])(
    'rejects invalid blog ID %p before calling fetch',
    async (id) => {
      await expect(getBlogEngagementBrowser(id)).rejects.toMatchObject({
        status: 400,
      });
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it('preserves API error messages and error codes', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ message: 'Already liked', error_code: 'duplicate' }, 409),
    );

    await expect(addBlogLikeBrowser(5)).rejects.toMatchObject({
      status: 409,
      message: 'Already liked',
      error_code: 'duplicate',
    });
  });

  it('uses the HTTP status when an error response is not JSON', async () => {
    fetchMock.mockResolvedValueOnce(new Response('upstream unavailable', { status: 503 }));

    await expect(recordBlogViewBrowser(5)).rejects.toMatchObject({
      status: 503,
      message: 'Blog engagement request failed (503)',
    });
  });
});
