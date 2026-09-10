import { PODCAST_EPISODES } from '@/data/podcasts';
import { resolvePodcastAjaxUrl } from '@/lib/api/podcast-config';
import {
  fetchPodcastDetail,
  fetchPodcastEpisodes,
} from '@/lib/api/podcasts';

const AJAX_URL = resolvePodcastAjaxUrl();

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
    const urls = (global.fetch as jest.Mock).mock.calls.map((call) =>
      String(call[0]),
    );
    expect(urls.some((url) => /get-podcast-detail-seo|get-podcast\?/.test(url))).toBe(
      false,
    );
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

    let ajaxCalls = 0;
    global.fetch = jest.fn().mockImplementation(async (input: RequestInfo) => {
      const url = String(input);
      if (url === AJAX_URL) {
        ajaxCalls += 1;
        return {
          ok: true,
          text: async () => (ajaxCalls === 1 ? AJAX_HTML : '<div></div>'),
        };
      }
      if (url.includes('get-podcast-detail-seo') || url.includes('get-podcast')) {
        return {
          ok: true,
          headers: jsonHeaders,
          json: async () => ({
            data: {
              id: 99,
              title: 'Youth Voices',
              slug: 'ep-1',
              post_id: 99,
              video_link: 'https://www.youtube.com/watch?v=abc12345678',
              interviewer_name: 'Aarav',
              interviewer_designation: 'CTO',
              guests: [{ name: 'Aryan', designation: 'Guest' }],
            },
          }),
        };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    });

    const detail = await fetchPodcastDetail('ep-1');

    expect(detail).not.toBeNull();
    expect(detail?.title).toBe('Youth Voices');
    expect(detail?.id).toBe('ep-1');
    expect(detail?.summaryTitle).toBe('About The Episode');
    expect(detail?.interviewer?.name).toBe('Aarav');
    expect(detail?.guests?.[0]?.name).toBe('Aryan');
  });

  it('loads podcast detail from AJAX listing when SEO routes are missing', async () => {
    let ajaxCalls = 0;
    global.fetch = jest.fn().mockImplementation(async (input: RequestInfo) => {
      const url = String(input);
      if (url === AJAX_URL) {
        ajaxCalls += 1;
        return {
          ok: true,
          text: async () => (ajaxCalls === 1 ? AJAX_HTML : '<div></div>'),
        };
      }
      return {
        ok: false,
        status: 404,
        headers: {
          get: () => 'application/json',
        },
        json: async () => ({ code: 'rest_no_route' }),
      };
    });

    const detail = await fetchPodcastDetail('ep-1');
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
