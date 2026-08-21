import Cookies from 'js-cookie';
import { rest } from 'msw';

import { samplePodcastItem } from '@/fixtures/podcast';
import { PODCAST_AJAX_URL } from '@/mocks/handlers';
import { server } from '@/mocks/server';

import {
  changePodcastModerationStatus,
  fetchPodcastModerationDetail,
  fetchPodcastModerationRows,
} from './podcast-moderation';

describe('podcast-moderation API', () => {
  beforeEach(() => {
    Cookies.set('token', 'podcast-mod-token');
  });

  afterEach(() => {
    Cookies.remove('token');
  });

  it('requires a token', async () => {
    Cookies.remove('token');
    await expect(fetchPodcastModerationRows('pending')).rejects.toThrow(
      /token is missing/i,
    );
  });

  it('loads pending rows from inactive status only', async () => {
    server.use(
      rest.get(
        'https://podcast-api.test/wp-json/mybpm/v1/list-podcasts',
        (req, res, ctx) => {
          const status = req.url.searchParams.get('status');
          if (status === 'draft') {
            return res(ctx.json({ podcasts: [] }));
          }
          const item = {
            ...samplePodcastItem,
            status: status ?? 'inactive',
            id: `pod-${status}`,
          };
          return res(ctx.json({ podcasts: [item] }));
        },
      ),
    );

    const rows = await fetchPodcastModerationRows('pending');
    expect(Array.isArray(rows)).toBe(true);
    expect(rows.every((row) => row.queue === 'pending')).toBe(true);
  });

  it('loads approved rows from active status', async () => {
    server.use(
      rest.get(
        'https://podcast-api.test/wp-json/mybpm/v1/list-podcasts',
        (_req, res, ctx) =>
          res(
            ctx.json({
              podcasts: [{ ...samplePodcastItem, status: 'active' }],
            }),
          ),
      ),
    );
    const rows = await fetchPodcastModerationRows('approved');
    expect(rows.every((row) => row.queue === 'approved')).toBe(true);
  });

  it('loads admin detail', async () => {
    const detail = await fetchPodcastModerationDetail('pod-1');
    expect(detail?.content.title).toBeTruthy();
    expect(detail?.meta).toBeTruthy();
  });

  it('changes podcast status and surfaces API failure', async () => {
    await expect(
      changePodcastModerationStatus({ postId: '1', status: 'active' }),
    ).resolves.toBeUndefined();

    server.use(
      rest.post(
        'https://podcast-api.test/wp-json/mybpm/v1/change-podcast-status',
        (_req, res, ctx) =>
          res(ctx.json({ success: false, message: 'Cannot change' })),
      ),
    );
    await expect(
      changePodcastModerationStatus({ postId: '1', status: 'inactive' }),
    ).rejects.toThrow(/Cannot change/);
  });

  it('throws on HTTP error', async () => {
    server.use(
      rest.get(
        'https://podcast-api.test/wp-json/mybpm/v1/list-podcasts',
        (_req, res, ctx) =>
          res(ctx.status(500), ctx.json({ message: 'Boom' })),
      ),
    );
    await expect(fetchPodcastModerationRows('pending')).rejects.toThrow(/Boom/);
  });

  it('falls back to public catalog for approved when signature fails', async () => {
    server.use(
      rest.get(
        'https://podcast-api.test/wp-json/mybpm/v1/list-podcasts',
        (_req, res, ctx) =>
          res(
            ctx.status(401),
            ctx.json({ message: 'Signature verification failed' }),
          ),
      ),
      rest.post(PODCAST_AJAX_URL, (_req, res, ctx) =>
        res(
          ctx.set('Content-Type', 'text/html'),
          ctx.body(`
              <div data-vid="abc123" data-slug="bridging-cultures"></div>
              <h1 class="episode-title"><a href="/podcasts/bridging-cultures">Bridging Cultures Through Art</a></h1>
              <div class="publish-date">15 July 2026</div>
              <div class="publish_content">An episode. View More</div>
              <div class="views">1,234 Views</div>
            `),
        ),
      ),
    );

    const rows = await fetchPodcastModerationRows('approved');
    expect(rows.length).toBeGreaterThan(0);
    expect(rows[0]?.title).toMatch(/Bridging Cultures/);
  });
});
