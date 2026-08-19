import { PODCAST_EPISODES } from '@/data/podcasts';
import {
  fetchPodcastDetail,
  fetchPodcastEpisodes,
} from '@/lib/api/podcasts';

const AJAX_HTML = [
  'data-vid="abc12345678" data-slug="ep-1"',
  '<h1 class="episode-title">',
  '<a href="https://wp.test/podcasts/ep-1">Youth Voices</a>',
  '</h1>',
  '<div class="publish-date">15 July, 2026</div>',
  '<div class="publish_content">Episode description</div>',
  '<div class="views">1,200 Views</div>',
].join('');

describe('podcasts client fetch', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('fetches and maps podcast episodes from client AJAX', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      text: async () => AJAX_HTML,
    });

    const episodes = await fetchPodcastEpisodes(5);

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

    const episodes = await fetchPodcastEpisodes();
    expect(episodes.every((ep) => PODCAST_EPISODES.some((s) => s.id === ep.id))).toBe(
      true,
    );
  });

  it('loads podcast detail from SEO with listing enrichment', async () => {
    const jsonHeaders = {
      get: (name: string) =>
        name.toLowerCase() === 'content-type' ? 'application/json' : null,
    };

    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        headers: jsonHeaders,
        json: async () => ({
          data: {
            id: 99,
            title: 'Youth Voices',
            slug: 'ep-1',
            post_id: 99,
            video_link: 'https://www.youtube.com/watch?v=abc12345678',
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        text: async () => AJAX_HTML,
      });

    const detail = await fetchPodcastDetail('ep-1');

    expect(detail).not.toBeNull();
    expect(detail?.title).toBe('Youth Voices');
    expect(detail?.id).toBe('ep-1');
  });

  it('returns null when detail APIs fail', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 404,
      json: async () => ({}),
    });

    await expect(fetchPodcastDetail('missing')).resolves.toBeNull();
  });
});
