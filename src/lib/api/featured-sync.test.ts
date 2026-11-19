import { rest } from 'msw';
import { server } from '@/mocks/server';
import {
  findFeaturedPlacementForRow,
  syncFeaturedPlacementFromSettings,
} from '@/lib/api/featured';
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
      { ...articleRow, sourceId: '99' },
      {
        ...EMPTY_PUBLISHING_SETTINGS,
        publishStory: true,
        featuredStory: true,
        featuredPosition: '1',
        visibleDays: 30,
      },
      { actorUserId: '42' },
    );

    // post-featured only queues the placement: no row is assumed to exist yet.
    expect(result.placement).toBeNull();
    expect(result.queued).toBe(true);
    expect(result.message).toMatch(/submitted for featuring/i);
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

  it('saves draft settings for non-featureable content types', async () => {
    const result = await syncFeaturedPlacementFromSettings(
      {
        ...articleRow,
        contentType: 'reel',
        typeLabel: 'Reel',
      },
      EMPTY_PUBLISHING_SETTINGS,
    );

    expect(result.placement).toBeNull();
    expect(result.message).toMatch(/Draft publishing settings saved/i);
  });

  it('updates an existing featured placement', async () => {
    await syncFeaturedPlacementFromSettings(
      articleRow,
      {
        ...EMPTY_PUBLISHING_SETTINGS,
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
        featuredStory: true,
        featuredPosition: '2',
        visibleDays: 14,
      },
      { actorUserId: '42' },
    );

    expect(result.placement).toBeNull();
    expect(result.queued).toBe(true);
    expect(result.message).toMatch(/update .* was submitted/i);
  });

  it('requires sign-in to create a featured placement', async () => {
    await expect(
      syncFeaturedPlacementFromSettings(
        {
          ...articleRow,
          sourceId: '99',
        },
        {
          ...EMPTY_PUBLISHING_SETTINGS,
          featuredStory: true,
          featuredPosition: '1',
        },
      ),
    ).rejects.toThrow(/Sign in is required/i);
  });

  it('finds an existing placement for a moderation row', async () => {
    await syncFeaturedPlacementFromSettings(
      articleRow,
      {
        ...EMPTY_PUBLISHING_SETTINGS,
        featuredStory: true,
        featuredPosition: '1',
      },
      { actorUserId: '42' },
    );

    const placement = await findFeaturedPlacementForRow(articleRow);
    expect(placement).toMatchObject({
      content_type: 'article',
      content_id: 27,
    });
  });
  it('surfaces a post-featured failure without calling removed endpoints', async () => {
    const removed: string[] = [];
    server.use(
      rest.post('https://api.test/api/stories/v1/post-featured', (_req, res, ctx) =>
        res(
          ctx.status(500),
          ctx.json({
            status_code: 500,
            data: null,
            message: 'Unable to queue featured content.',
          }),
        ),
      ),
      rest.post('https://api.test/api/stories/v1/remove-featured', (_req, res, ctx) => {
        removed.push('remove-featured');
        return res(ctx.status(404), ctx.json({ message: 'Not Found' }));
      }),
      rest.post('https://api.test/api/stories/v1/update-featured', (_req, res, ctx) => {
        removed.push('update-featured');
        return res(ctx.status(404), ctx.json({ message: 'Not Found' }));
      }),
    );
    await expect(
      syncFeaturedPlacementFromSettings(
        articleRow,
        {
          ...EMPTY_PUBLISHING_SETTINGS,
          featuredStory: true,
          featuredPosition: '1',
          visibleDays: 30,
        },
        { actorUserId: '42' },
      ),
    ).rejects.toThrow(/Unable to queue featured content/i);
    expect(removed).toEqual([]);
  });});
