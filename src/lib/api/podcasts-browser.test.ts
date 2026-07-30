import { PODCAST_EPISODES } from '@/data/podcasts';
import {
  fetchPodcastDetailInBrowser,
  fetchPodcastEpisodesInBrowser,
  isStaticPodcastFallback,
} from '@/lib/api/podcasts-browser';

const AJAX_HTML = [
  'data-vid="abc12345678" data-slug="ep-1"',
  '<h1 class="episode-title">',
  '<a href="https://wp.test/podcasts/ep-1">Youth Voices</a>',
  '</h1>',
  '<div class="publish-date">15 July, 2026</div>',
  '<div class="publish_content">Episode description</div>',
  '<div class="views">1,200 Views</div>',
].join('');

describe('podcasts-browser', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('detects static fallback episodes', () => {
    expect(isStaticPodcastFallback(PODCAST_EPISODES)).toBe(true);
    expect(isStaticPodcastFallback([])).toBe(true);
    expect(
      isStaticPodcastFallback([
        {
          ...PODCAST_EPISODES[0],
          id: 'live-episode',
        },
      ]),
    ).toBe(false);
  });

  it('fetches and maps podcast episodes from browser AJAX', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      text: async () => AJAX_HTML,
    });

    const episodes = await fetchPodcastEpisodesInBrowser(5);

    expect(episodes).toHaveLength(1);
    expect(episodes[0]?.title).toBe('Youth Voices');
    expect(episodes[0]?.id).toBe('ep-1');
  });

  it('throws when AJAX listing fails', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 500,
      text: async () => 'error',
    });

    await expect(fetchPodcastEpisodesInBrowser()).rejects.toThrow(
      /Podcast AJAX failed/i,
    );
  });

  it('loads podcast detail from SEO endpoint with listing enrichment', async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: {
            id: 99,
            title: 'Youth Voices',
            slug: 'ep-1',
            video_link: 'https://www.youtube.com/watch?v=abc12345678',
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        text: async () => AJAX_HTML,
      });

    const detail = await fetchPodcastDetailInBrowser('ep-1');

    expect(detail).not.toBeNull();
    expect(detail?.title).toBe('Youth Voices');
    expect(detail?.id).toBe('ep-1');
  });

  it('returns null when SEO endpoint fails', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 404,
      json: async () => ({}),
    });

    await expect(fetchPodcastDetailInBrowser('missing')).resolves.toBeNull();
  });

  it('returns null when SEO payload has no title', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: { slug: 'ep-1' } }),
    });

    await expect(fetchPodcastDetailInBrowser('ep-1')).resolves.toBeNull();
  });
});
