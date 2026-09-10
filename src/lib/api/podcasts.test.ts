import { rest } from 'msw';

import { PODCAST_AJAX_URL, PODCAST_LIST_URL } from '@/mocks/handlers';
import { server } from '@/mocks/server';

import { resolvePodcastCategoryTags } from '@/lib/mappers/podcast-to-ui';

import {
  fetchPodcastByEncodedId,
  fetchPodcastBySlug,
  fetchPodcastDetail,
  fetchPodcastDetailFromManagementInBrowser,
  fetchPodcastEpisodes,
  fetchAllPodcastListing,
  fetchPodcastListing,
  fetchPublicPodcastPage,
} from './podcasts';
import { parsePodcastAjaxHtml } from './podcast-config';

jest.mock('js-cookie', () => ({
  get: jest.fn((key: string) =>
    key === 'token' ? 'test-podcast-token' : undefined,
  ),
}));

describe('podcasts API', () => {
  it('parses AJAX HTML cards', () => {
    const items = parsePodcastAjaxHtml(`
      <div data-vid="yt1" data-slug="ep-one"></div>
      <h1 class="episode-title"><a href="/podcasts/ep-one">Episode &amp; One</a></h1>
      <div class="publish-date">1 Jan 2026</div>
      <div class="publish_content">Hello world View More</div>
      <div class="views">2,000 Views</div>
    `);
    expect(items).toHaveLength(1);
    expect(items[0]?.title).toBe('Episode & One');
    expect(items[0]?.video_link).toContain('yt1');
    expect(items[0]?.views).toBe('2000');
  });

  it('parses pipe categories and ss-category markers from AJAX cards', () => {
    const withPipes = parsePodcastAjaxHtml(`
      <div data-vid="yt2" data-slug="ep-pipes"></div>
      <h1 class="episode-title"><a href="/podcasts/ep-pipes">Pipes Ep</a></h1>
      <div class="publish_content">Podcast | Informative Discussion | Youth &amp; Opportunities This video brings an insightful discussion View More</div>
    `);
    expect(withPipes[0]?.tags).toEqual([
      'Podcast',
      'Informative Discussion',
      'Youth & Opportunities',
    ]);

    const withMarker = parsePodcastAjaxHtml(`
      <div data-vid="yt3" data-slug="ep-marker"></div>
      <h1 class="episode-title"><a href="/podcasts/ep-marker">Marker Ep</a></h1>
      <div class="publish_content"><!--ss-category:Volunteering-->Short teaser about youth View More</div>
    `);
    expect(withMarker[0]?.categories).toEqual(['Volunteering']);
    expect(withMarker[0]?.tags).toEqual(['Volunteering']);
  });

  it('posts public list pages with page and limit like article/blog', async () => {
    let requestBody: { page?: number; limit?: number } | null = null;
    let authCatalogCalls = 0;
    server.use(
      rest.post(PODCAST_LIST_URL, async (req, res, ctx) => {
        requestBody = (await req.json()) as typeof requestBody;
        return res(
          ctx.json({
            podcasts: [
              {
                id: 'pod-1',
                podcast_id: 1,
                slug: 'bridging-cultures',
                title: 'Bridging Cultures Through Art',
              },
            ],
            total: 18,
            meta: { page: 1, limit: 4, total: 18, totalPages: 5 },
          }),
        );
      }),
      rest.get(
        'https://podcast-api.test/wp-json/mybpm/v1/list-podcasts',
        (_req, res, ctx) => {
          authCatalogCalls += 1;
          return res(ctx.json({ podcasts: [] }));
        },
      ),
    );

    const page = await fetchPublicPodcastPage({ page: 1, limit: 4 });
    expect(page.items).toHaveLength(1);
    expect(page.total).toBe(18);
    expect(requestBody).toMatchObject({ page: 1, limit: 4 });
    expect(requestBody).not.toHaveProperty('action');
    expect(authCatalogCalls).toBe(0);
  });

  it('loads listing from admin-ajax', async () => {
    const items = await fetchPodcastListing();
    expect(items.length).toBeGreaterThan(0);
    expect(items[0]?.slug).toBe('bridging-cultures');
  });

  it('walks admin-ajax pages for the full catalog', async () => {
    const items = await fetchAllPodcastListing();
    expect(items.length).toBeGreaterThan(0);
    expect(items[0]?.slug).toBe('bridging-cultures');
  });

  it('returns empty listing when AJAX fails', async () => {
    server.use(
      rest.post(PODCAST_AJAX_URL, (_req, res, ctx) =>
        res(ctx.status(500), ctx.body('error')),
      ),
    );
    await expect(fetchPodcastListing()).rejects.toThrow(/Podcast AJAX failed/i);
  });

  it('maps episodes and falls back to static when AJAX is empty', async () => {
    server.use(
      rest.post(PODCAST_AJAX_URL, (_req, res, ctx) =>
        res(ctx.set('Content-Type', 'text/html'), ctx.body('<div></div>')),
      ),
    );
    const episodes = await fetchPodcastEpisodes();
    expect(episodes.length).toBeGreaterThan(0);
    expect(episodes[0]?.href).toContain('/podcasts/');
  });

  it('loads detail via SEO REST enriched from listing', async () => {
    await expect(fetchPodcastBySlug('bridging-cultures')).resolves.toMatchObject({
      title: expect.any(String),
    });
    await expect(fetchPodcastByEncodedId('pod-1')).resolves.toMatchObject({
      title: expect.any(String),
    });

    const detail = await fetchPodcastDetail('bridging-cultures');
    expect(detail?.title).toBeTruthy();
  });

  it('hydrates category from get-podcast when SEO omits tags/categories', async () => {
    server.use(
      rest.get(
        'https://podcast-api.test/wp-json/mybpm/v1/get-podcast-detail-seo',
        (req, res, ctx) => {
          const podcastId = req.url.searchParams.get('podcast_id');
          return res(
            ctx.json({
              data: {
                id: 3559,
                title: "Sonali's Podcast 001",
                description:
                  'Basic information displayed on podcast cards and detail page.',
                thumbnail:
                  'https://img.youtube.com/vi/RLw7AgyNSDg/sddefault.jpg',
                slug: podcastId,
              },
            }),
          );
        },
      ),
      rest.get(
        'https://podcast-api.test/wp-json/mybpm/v1/get-podcast',
        (req, res, ctx) => {
          const postId = req.url.searchParams.get('post_id');
          const encodedId = req.url.searchParams.get('encoded_id');
          // Plugin 404s when encoded_id is the numeric post id.
          if (encodedId) {
            return res(
              ctx.status(404),
              ctx.json({ code: 'rest_no_route' }),
            );
          }
          if (postId === '3559') {
            return res(
              ctx.json({
                data: {
                  id: 3559,
                  title: "Sonali's Podcast 001",
                  interviewer_toggle: '0',
                  interviewer_name: 'Sonali',
                  interviewer_designation: 'Youth Leadership',
                  guests: [{ name: 'Sonali', designation: 'GM' }],
                },
              }),
            );
          }
          return res(ctx.status(400), ctx.json({ error: 'not found' }));
        },
      ),
      rest.post(PODCAST_AJAX_URL, (_req, res, ctx) =>
        res(
          ctx.set('Content-Type', 'text/html'),
          ctx.body(`
            <div data-vid="RLw7AgyNSDg" data-slug="sonalis-podcast-001" data-post-id="3559"></div>
            <h1 class="episode-title"><a href="/podcasts/sonalis-podcast-001">Sonali's Podcast 001</a></h1>
            <div class="publish-date">31 August 2026</div>
            <div class="publish_content">Basic information displayed on podcast cards. View More</div>
            <div class="views">0 Views</div>
          `),
        ),
      ),
    );

    const detail = await fetchPodcastDetail('sonalis-podcast-001');
    expect(detail?.tag).toBe('Youth Leadership');
    expect(detail?.tags).toEqual(['Youth Leadership']);

    const listing = await fetchPodcastListing();
    expect(resolvePodcastCategoryTags(listing[0] ?? {})).toEqual([]);
  });

  it('falls back to full AJAX listing when SEO REST is unavailable', async () => {
    server.use(
      rest.get(
        'https://podcast-api.test/wp-json/mybpm/v1/get-podcast-detail-seo',
        (_req, res, ctx) =>
          res(
            ctx.status(404),
            ctx.json({
              code: 'rest_no_route',
              message: 'No route was found matching the URL and request method.',
            }),
          ),
      ),
      rest.get(
        'https://podcast-api.test/wp-json/mybpm/v1/get-podcast',
        (_req, res, ctx) =>
          res(ctx.status(404), ctx.json({ code: 'rest_no_route' })),
      ),
    );

    const detail = await fetchPodcastDetail('bridging-cultures');
    expect(detail?.title).toBe('Bridging Cultures Through Art');
    expect(detail?.summaryTitle).toBe('About The Episode');
  });

  it('returns null for detail ids missing from APIs', async () => {
    server.use(
      rest.get(
        'https://podcast-api.test/wp-json/mybpm/v1/get-podcast-detail-seo',
        (req, res, ctx) => {
          const podcastId = req.url.searchParams.get('podcast_id');
          if (podcastId === 'missing-detail-ep') {
            return res(
              ctx.status(400),
              ctx.json({ status_code: 400, error: 'podcast is not found' }),
            );
          }
          return res(ctx.json({ data: { slug: podcastId, title: 'Test' } }));
        },
      ),
      rest.get(
        'https://podcast-api.test/wp-json/mybpm/v1/get-podcast',
        (_req, res, ctx) =>
          res(ctx.status(400), ctx.json({ error: 'not found' })),
      ),
    );

    await expect(fetchPodcastDetail('missing-detail-ep')).resolves.toBeNull();
  });

  it('loads My Stories podcast detail via get-detail-admin only', async () => {
    const seoCalls: string[] = [];
    const adminCalls: string[] = [];
    const ajaxCalls: string[] = [];

    server.use(
      rest.get(
        'https://podcast-api.test/wp-json/mybpm/v1/get-podcast-detail-seo',
        (req, res, ctx) => {
          seoCalls.push(req.url.searchParams.get('podcast_id') ?? '');
          return res(
            ctx.status(400),
            ctx.json({ status_code: 400, error: 'podcast is not found' }),
          );
        },
      ),
      rest.get(
        'https://podcast-api.test/wp-json/mybpm/v1/get-detail-admin',
        (req, res, ctx) => {
          adminCalls.push(req.url.searchParams.get('encoded_id') ?? '');
          return res(
            ctx.json({
              data: {
                encoded_id: 'pending-podcast-id',
                title: 'Pending podcast from management',
                status: '3',
              },
            }),
          );
        },
      ),
      rest.post(PODCAST_AJAX_URL, (_req, res, ctx) => {
        ajaxCalls.push('ajax');
        return res(ctx.status(500));
      }),
    );

    const detail =
      await fetchPodcastDetailFromManagementInBrowser('pending-podcast-id');
    expect(detail?.title).toBe('Pending podcast from management');
    expect(adminCalls).toEqual(['pending-podcast-id']);
    expect(seoCalls).toEqual([]);
    expect(ajaxCalls).toEqual([]);
  });

  it('returns null for My Stories podcast detail when get-detail-admin fails', async () => {
    server.use(
      rest.get(
        'https://podcast-api.test/wp-json/mybpm/v1/get-detail-admin',
        (_req, res, ctx) =>
          res(ctx.status(403), ctx.json({ message: 'Forbidden' })),
      ),
    );

    await expect(
      fetchPodcastDetailFromManagementInBrowser('pending-podcast-id'),
    ).resolves.toBeNull();
  });
});
