import { samplePodcastItem } from '@/fixtures/podcast';

import {
  fetchPublicAjaxCatalog,
  slicePublicPodcastCatalog,
} from './podcast-ajax-catalog';

describe('slicePublicPodcastCatalog', () => {
  it('returns article/blog-style page meta from the public catalog', () => {
    const items = [
      samplePodcastItem,
      { ...samplePodcastItem, id: 'pod-2', slug: 'second', podcast_id: 2 },
      { ...samplePodcastItem, id: 'pod-3', slug: 'third', podcast_id: 3 },
    ];

    const page = slicePublicPodcastCatalog(items, 2, 1);

    expect(page.podcasts).toHaveLength(1);
    expect(page.podcasts[0]?.slug).toBe('second');
    expect(page.total).toBe(3);
    expect(page.meta).toEqual({
      page: 2,
      limit: 1,
      total: 3,
      totalPages: 3,
    });
  });

  it('returns an empty page with at least one reported page', () => {
    expect(slicePublicPodcastCatalog([], 3, 10)).toEqual({
      podcasts: [],
      total: 0,
      meta: { page: 3, limit: 10, total: 0, totalPages: 1 },
    });
  });
});

describe('fetchPublicAjaxCatalog', () => {
  let fetchMock: jest.SpyInstance;
  let now = Date.UTC(2020, 0, 1);

  beforeEach(() => {
    now += 120_000;
    jest.useFakeTimers();
    jest.setSystemTime(now);
    fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockRejectedValue(new Error('Unexpected fetch in test'));
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  function htmlResponse(html: string, status = 200): Response {
    return {
      ok: status >= 200 && status < 300,
      text: async () => html,
    } as Response;
  }

  function card(slug: string): string {
    return `<h1 class="episode-title"><a href="/podcasts/${slug}/">${slug}</a></h1>`;
  }

  it('loads pages until empty and deduplicates items from later pages', async () => {
    fetchMock
      .mockResolvedValueOnce(htmlResponse(card('episode-1')))
      .mockResolvedValueOnce(
        htmlResponse(`${card('episode-1')}${card('episode-2')}`),
      )
      .mockResolvedValueOnce(htmlResponse(''));

    await expect(fetchPublicAjaxCatalog()).resolves.toMatchObject([
      { slug: 'episode-1' },
      { slug: 'episode-2' },
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[0]?.[1]).toEqual(
      expect.objectContaining({
        method: 'POST',
        cache: 'no-store',
        headers: expect.objectContaining({
          'Content-Type': 'application/x-www-form-urlencoded',
        }),
      }),
    );
  });

  it('stops pagination when a page contains only duplicate items', async () => {
    fetchMock
      .mockResolvedValueOnce(htmlResponse(card('episode-1')))
      .mockResolvedValueOnce(htmlResponse(card('episode-1')));

    await expect(fetchPublicAjaxCatalog()).resolves.toMatchObject([
      { slug: 'episode-1' },
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('caches an empty catalog returned by an unsuccessful response', async () => {
    fetchMock.mockResolvedValueOnce(htmlResponse('unavailable', 503));

    const first = await fetchPublicAjaxCatalog();
    const second = await fetchPublicAjaxCatalog();

    expect(first).toEqual([]);
    expect(second).toBe(first);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('propagates network errors instead of disguising them as an empty catalog', async () => {
    fetchMock.mockRejectedValueOnce(new Error('network down'));

    await expect(fetchPublicAjaxCatalog()).rejects.toThrow('network down');
  });

  it('fetches again after the catalog cache expires', async () => {
    fetchMock
      .mockResolvedValueOnce(htmlResponse(card('episode-1')))
      .mockResolvedValueOnce(htmlResponse(''))
      .mockResolvedValueOnce(htmlResponse(''));

    await fetchPublicAjaxCatalog();
    jest.advanceTimersByTime(60_001);
    await fetchPublicAjaxCatalog();

    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
