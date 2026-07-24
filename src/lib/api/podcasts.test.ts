import { rest } from 'msw';

import { samplePodcastItem } from '@/fixtures/podcast';
import { server } from '@/mocks/server';

import {
  fetchListPodcasts,
  fetchPodcastAjaxListing,
  fetchPodcastByEncodedId,
  fetchPodcastBySlug,
  fetchPodcastCdnListing,
  getAllPodcastDetailIds,
  getPodcastApiItems,
  getPodcastDetailContent,
  getPodcastEpisodeCard,
  getPodcastEpisodes,
  parsePodcastAjaxHtml,
} from './podcasts';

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

  it('loads CDN listing first', async () => {
    const items = await fetchPodcastCdnListing();
    expect(items.some((item) => item.slug === samplePodcastItem.slug)).toBe(true);
  });

  it('falls through CDN → list-podcasts → AJAX', async () => {
    const items = await getPodcastApiItems();
    expect(items.length).toBeGreaterThan(0);

    server.use(
      rest.get(
        'https://cdn.test/podcast/wp-content/uploads/podcast_listing.json',
        (_req, res, ctx) => res(ctx.status(404), ctx.json({})),
      ),
    );
    const fromApi = await getPodcastApiItems();
    expect(fromApi.length).toBeGreaterThan(0);
  });

  it('maps episodes and falls back to static when APIs empty', async () => {
    server.use(
      rest.get(
        'https://cdn.test/podcast/wp-content/uploads/podcast_listing.json',
        (_req, res, ctx) => res(ctx.json({ podcasts: [] })),
      ),
      rest.get(
        'https://podcast-api.test/wp-json/mybpm/v1/list-podcasts',
        (_req, res, ctx) => res(ctx.json({ podcasts: [] })),
      ),
      rest.post(
        'https://podcast-api.test/wp-admin/admin-ajax.php',
        (_req, res, ctx) =>
          res(ctx.set('Content-Type', 'text/html'), ctx.body('<div></div>')),
      ),
    );
    const episodes = await getPodcastEpisodes();
    expect(episodes.length).toBeGreaterThan(0);
    expect(episodes[0]?.href).toContain('/podcasts/');
  });

  it('fetches list-podcasts and detail endpoints', async () => {
    const list = await fetchListPodcasts({ page: 1, limit: 6 });
    expect(list.length).toBeGreaterThan(0);

    await expect(fetchPodcastBySlug('bridging-cultures')).resolves.toMatchObject({
      title: samplePodcastItem.title,
    });
    await expect(fetchPodcastByEncodedId('pod-1')).resolves.toMatchObject({
      title: samplePodcastItem.title,
    });
  });

  it('parses AJAX listing via POST', async () => {
    const items = await fetchPodcastAjaxListing({ page: 1, limit: 6 });
    expect(items[0]?.slug).toBe('bridging-cultures');
  });

  it('loads detail content and episode card', async () => {
    const detail = await getPodcastDetailContent('bridging-cultures');
    expect(detail?.title).toBeTruthy();

    const card = await getPodcastEpisodeCard('bridging-cultures');
    expect(card?.title).toBeTruthy();
  });

  it('collects podcast detail ids', async () => {
    const ids = await getAllPodcastDetailIds();
    expect(ids.length).toBeGreaterThan(0);
  });

  it('keeps listing episodes on homepage; detail route still hides missing', async () => {
    server.use(
      rest.get(
        'https://cdn.test/podcast/wp-content/uploads/podcast_listing.json',
        (_req, res, ctx) =>
          res(
            ctx.json({
              podcasts: [
                samplePodcastItem,
                {
                  slug: 'missing-detail-ep',
                  title: 'Missing Detail Episode',
                  thumbnail: '/images/podcast.jpg',
                },
              ],
            }),
          ),
      ),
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
          return res(ctx.json({ data: samplePodcastItem }));
        },
      ),
      rest.get(
        'https://podcast-api.test/wp-json/mybpm/v1/get-podcast',
        (req, res, ctx) => {
          const encodedId = req.url.searchParams.get('encoded_id');
          const podcastId = req.url.searchParams.get('podcast_id');
          const key = encodedId || podcastId;
          if (key === 'missing-detail-ep') {
            return res(
              ctx.status(400),
              ctx.json({ status_code: 400, error: 'podcast is not found' }),
            );
          }
          return res(ctx.json({ data: samplePodcastItem }));
        },
      ),
    );

    const episodes = await getPodcastEpisodes();
    expect(episodes.some((ep) => ep.id === 'bridging-cultures')).toBe(true);
    // Homepage strip uses listing only (no detail fan-out) so beta Docker works.
    expect(episodes.some((ep) => ep.id === 'missing-detail-ep')).toBe(true);

    await expect(getPodcastDetailContent('missing-detail-ep')).resolves.toBeNull();
  });
});
