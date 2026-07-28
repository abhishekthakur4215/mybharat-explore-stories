import {
  syncFeaturedPlacementFromSettings,
} from '@/lib/api/featured-sync';
import { EMPTY_PUBLISHING_SETTINGS } from '@/lib/moderation/publishing-settings';
import type { ModerationSubmissionRow } from '@/types/moderation';

jest.mock('js-cookie', () => ({
  get: jest.fn((key: string) =>
    key === 'token' ? 'test-featured-token' : undefined,
  ),
}));

const articleRow: ModerationSubmissionRow = {
  id: 'article-27',
  sourceId: '27',
  title: 'Backend Test',
  contentType: 'article',
  typeLabel: 'Article',
  submittedBy: 'Test User',
  userType: 'Youth',
  state: 'DELHI',
  district: 'New Delhi',
  dateLabel: '17 Jul 2026',
  dateIso: '2026-07-17',
  queue: 'approved',
  published: true,
  reviewHref: '/review-submission/article/article-uuid',
};

describe('featured-sync', () => {
  it('creates a featured article placement from publishing settings', async () => {
    const result = await syncFeaturedPlacementFromSettings(
      articleRow,
      {
        ...EMPTY_PUBLISHING_SETTINGS,
        publishStory: true,
        featuredStory: true,
        featuredPosition: '1',
        visibleDays: 30,
      },
      { actorUserId: '42' },
    );

    expect(result.placement).toMatchObject({
      content_type: 'article',
      content_id: 27,
      featured: true,
    });
    expect(result.message).toMatch(/featured/i);
  });

  it('removes a featured article placement when featuredStory is off', async () => {
    await syncFeaturedPlacementFromSettings(
      articleRow,
      {
        ...EMPTY_PUBLISHING_SETTINGS,
        publishStory: true,
        featuredStory: true,
        featuredPosition: '1',
        visibleDays: 30,
      },
      { actorUserId: '42' },
    );

    const result = await syncFeaturedPlacementFromSettings(
      articleRow,
      {
        ...EMPTY_PUBLISHING_SETTINGS,
        publishStory: true,
        featuredStory: false,
        featuredPosition: '',
        visibleDays: 30,
      },
      { actorUserId: '42' },
    );

    expect(result.placement).toBeNull();
    expect(result.message).toMatch(/Removed/i);
  });

  it('throws when featuring an article without a numeric content id', async () => {
    await expect(
      syncFeaturedPlacementFromSettings(
        {
          ...articleRow,
          id: 'article-art-1',
          sourceId: 'art-1',
        },
        {
          ...EMPTY_PUBLISHING_SETTINGS,
          featuredStory: true,
          featuredPosition: '1',
        },
        { actorUserId: '42' },
      ),
    ).rejects.toThrow(/numeric content id/i);
  });
});
