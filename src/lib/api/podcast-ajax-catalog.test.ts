import { samplePodcastItem } from '@/fixtures/podcast';

import { slicePublicPodcastCatalog } from './podcast-ajax-catalog';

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
});
