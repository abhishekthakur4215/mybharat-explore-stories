import { rest } from 'msw';

import { samplePodcastItem } from '@/fixtures/podcast';
import { server } from '@/mocks/server';

import { getPodcastDetailContent } from './podcast-detail-content';

const SEO_URL =
  'https://podcast-api.test/wp-json/mybpm/v1/get-podcast-detail-seo';
const GET_URL = 'https://podcast-api.test/wp-json/mybpm/v1/get-podcast';

describe('getPodcastDetailContent', () => {
  it('maps SEO payload to title, description, and thumbnail', async () => {
    const content = await getPodcastDetailContent('bridging-cultures');
    expect(content?.title).toBe(samplePodcastItem.title);
    expect(content?.description).toContain('community art');
    expect(content?.imageSrc).toBeTruthy();
  });

  it('falls back to get-podcast when SEO has no title', async () => {
    server.use(
      rest.get(SEO_URL, (_req, res, ctx) =>
        res(ctx.json({ data: { slug: 'bridging-cultures' } })),
      ),
      rest.get(GET_URL, (_req, res, ctx) =>
        res(
          ctx.json({
            data: {
              ...samplePodcastItem,
              title: 'Hydrated from get-podcast',
            },
          }),
        ),
      ),
    );

    const content = await getPodcastDetailContent('bridging-cultures');
    expect(content?.title).toBe('Hydrated from get-podcast');
    expect(content?.imageSrc).toBeTruthy();
  });

  it('returns null when public endpoints fail', async () => {
    server.use(
      rest.get(SEO_URL, (_req, res, ctx) => res(ctx.status(404))),
      rest.get(GET_URL, (_req, res, ctx) => res(ctx.status(404))),
    );

    await expect(
      getPodcastDetailContent('missing-episode'),
    ).resolves.toBeNull();
  });
});
