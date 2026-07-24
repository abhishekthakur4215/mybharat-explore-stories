import {
  getModerationApprovedRows,
  getModerationFeaturedItems,
  getModerationPendingRows,
  getModerationPodcastRows,
  getModerationReviewContent,
  getModerationStats,
  getModerationSubmissionMeta,
} from './moderation';

describe('moderation SSR helpers', () => {
  const previousFeaturedToken = process.env.NEXT_PUBLIC_FEATURED_API_TOKEN;

  beforeAll(() => {
    process.env.NEXT_PUBLIC_FEATURED_API_TOKEN = 'test-featured-token';
  });

  afterAll(() => {
    if (previousFeaturedToken === undefined) {
      delete process.env.NEXT_PUBLIC_FEATURED_API_TOKEN;
    } else {
      process.env.NEXT_PUBLIC_FEATURED_API_TOKEN = previousFeaturedToken;
    }
  });

  it('returns empty shells for written queues', async () => {
    await expect(getModerationPendingRows()).resolves.toEqual([]);
    await expect(getModerationApprovedRows()).resolves.toEqual([]);
    await expect(getModerationSubmissionMeta('written', '1')).resolves.toBeNull();
  });

  it('hydrates featured placements from the featured API', async () => {
    const items = await getModerationFeaturedItems();
    expect(items.length).toBeGreaterThan(0);
    expect(items.some((item) => item.contentType === 'written')).toBe(true);
    expect(items.every((item) => item.featuredRecordId != null)).toBe(true);
  });

  it('returns static stat cards', async () => {
    const stats = await getModerationStats();
    expect(stats.length).toBeGreaterThan(0);
  });

  it('loads podcast moderation rows from public feed', async () => {
    const approved = await getModerationPodcastRows('approved');
    expect(Array.isArray(approved)).toBe(true);
    const pending = await getModerationPodcastRows('pending');
    expect(Array.isArray(pending)).toBe(true);
  });

  it('resolves review content by type', async () => {
    await expect(getModerationReviewContent('written', '101')).resolves.not.toBeNull();
    await expect(
      getModerationReviewContent('podcast', 'bridging-cultures'),
    ).resolves.toBeTruthy();
    await expect(getModerationReviewContent('other', '1')).resolves.toBeNull();
  });
});
