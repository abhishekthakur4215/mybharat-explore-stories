import Cookies from 'js-cookie';

import {
  getArticleEngagementBrowser,
  likeArticleBrowser,
  recordArticleViewBrowser,
  unlikeArticleBrowser,
} from './articles-engagement-client';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('browser articles engagement client', () => {
  let fetchMock: jest.SpyInstance;

  beforeEach(() => {
    Cookies.set('token', 'article-token');
    fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockRejectedValue(new Error('Unexpected fetch in test'));
  });

  afterEach(() => {
    Cookies.remove('token');
    jest.restoreAllMocks();
  });

  it('sends authenticated likes and unwraps the API data envelope', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        data: {
          article_id: 27.8,
          like_count: 6.9,
          liked_by_me: true,
          user_id: 4.7,
          created_at: ' 2026-11-18 ',
          view_count: 12.9,
        },
      }),
    );

    await expect(likeArticleBrowser('27?source=home')).resolves.toEqual({
      article_id: 27,
      like_count: 6,
      liked_by_me: true,
      user_id: 4,
      created_at: '2026-11-18',
      view_count: 12,
    });

    expect(fetchMock.mock.calls[0]?.[0]).toEqual(
      expect.stringContaining('/articles/like-article'),
    );
    expect(fetchMock.mock.calls[0]?.[1]).toEqual(
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer article-token',
          token: 'article-token',
          'x-tenant-id': expect.any(String),
        }),
        body: JSON.stringify({ article_id: 27 }),
        cache: 'no-store',
      }),
    );
  });

  it('uses the fallback article ID and clamps malformed mutation values', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ like_count: '-3.2', liked_by_me: 0 }),
    );

    await expect(unlikeArticleBrowser(8)).resolves.toEqual({
      article_id: 8,
      like_count: 0,
      liked_by_me: false,
    });
  });

  it('requires auth for likes but allows an anonymous view and engagement read', async () => {
    Cookies.remove('token');

    await expect(likeArticleBrowser(3)).rejects.toMatchObject({ status: 401 });
    expect(fetchMock).not.toHaveBeenCalled();

    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({ data: { view_count: '4.9', view_id: '10', user_id: 2 } }),
      )
      .mockResolvedValueOnce(jsonResponse({ data: { like_count: '2.7' } }));

    await expect(recordArticleViewBrowser(3)).resolves.toMatchObject({
      article_id: 3,
      view_id: 0,
      user_id: 2,
      view_count: 4,
    });
    const view = await getArticleEngagementBrowser(3);
    expect(view).toEqual({
      article_id: 3,
      view_count: 0,
      like_count: 2,
      liked_by_me: false,
    });
  });

  it.each(['', 'abc', '0', '-2', 'Infinity'])(
    'rejects invalid article ID %p before making a request',
    async (id) => {
      await expect(getArticleEngagementBrowser(id)).rejects.toMatchObject({
        status: 400,
      });
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it('surfaces API errors and falls back when an error response is not JSON', async () => {
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({ message: 'Rate limited', error_code: 'slow_down' }, 429),
      )
      .mockResolvedValueOnce(new Response('not json', { status: 503 }));

    await expect(likeArticleBrowser(12)).rejects.toMatchObject({
      status: 429,
      message: 'Rate limited',
      error_code: 'slow_down',
    });
    await expect(recordArticleViewBrowser(12)).rejects.toMatchObject({
      status: 503,
      message: 'Engagement request failed (503)',
    });
  });

  it('fills missing view metadata without inventing API identifiers', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ data: { view_count: '5.8' } }));

    const result = await recordArticleViewBrowser(44);

    expect(result).toMatchObject({
      article_id: 44,
      view_id: 0,
      user_id: 0,
      view_count: 5,
    });
    expect(Number.isNaN(Date.parse(result.viewed_at))).toBe(false);
  });
});
