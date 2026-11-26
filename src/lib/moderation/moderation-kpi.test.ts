import Cookies from 'js-cookie';

import {
  fetchCombinedModerationKpi,
  formatModerationWeekDelta,
  sumModerationKpi,
} from '@/lib/moderation/moderation-kpi';
import { EMPTY_MODERATION_KPI } from '@/lib/moderation/kpi-normalize';

jest.mock('@/lib/api/blog-moderation', () => ({
  fetchBlogModerationKpi: jest.fn().mockResolvedValue({
    pending: 32,
    approved: 350,
    rejected: 25,
    this_week: { pending: 0, approved: 10, rejected: 2 },
  }),
  isBlogWpApiConfigured: jest.fn().mockReturnValue(true),
}));

jest.mock('@/lib/api/articles', () => ({
  fetchArticleModerationKpi: jest.fn().mockResolvedValue({
    pending: 4,
    approved: 16,
    rejected: 7,
    this_week: { pending: 1, approved: 9, rejected: 4 },
  }),
  isArticlesApiConfigured: jest.fn().mockReturnValue(true),
}));

jest.mock('@/lib/api/podcast-moderation', () => ({
  fetchPodcastModerationKpi: jest.fn().mockResolvedValue({
    pending: 0,
    approved: 0,
    rejected: 0,
    this_week: { pending: 0, approved: 0, rejected: 0 },
  }),
}));

jest.mock('@/lib/api/podcast-config', () => ({
  isPodcastApiConfigured: jest.fn().mockReturnValue(false),
}));

jest.mock('@/lib/api/reel-moderation', () => ({
  fetchReelModerationKpi: jest.fn().mockResolvedValue({
    pending: 2,
    approved: 5,
    rejected: 1,
    this_week: { pending: 1, approved: 2, rejected: 0 },
  }),
}));

jest.mock('@/lib/api/reels', () => ({
  isReelsApiConfigured: jest.fn().mockReturnValue(false),
}));

describe('moderation-kpi', () => {
  beforeEach(() => {
    Cookies.set('token', 'kpi-token');
  });

  afterEach(() => {
    Cookies.remove('token');
  });

  it('formats non-negative week deltas', () => {
    expect(formatModerationWeekDelta(5)).toBe('+5');
    expect(formatModerationWeekDelta(-2)).toBe('+0');
  });

  it('sums blog and article KPI counts', () => {
    const blog = {
      pending: 32,
      approved: 350,
      rejected: 25,
      this_week: { pending: 0, approved: 10, rejected: 2 },
    };
    const article = {
      pending: 4,
      approved: 16,
      rejected: 7,
      this_week: { pending: 1, approved: 9, rejected: 4 },
    };

    expect(sumModerationKpi(blog, article)).toEqual({
      pending: 36,
      approved: 366,
      rejected: 32,
      this_week: { pending: 1, approved: 19, rejected: 6 },
    });
  });

  it('fetches combined KPI from both configured sources', async () => {
    const kpi = await fetchCombinedModerationKpi();
    expect(kpi.pending).toBe(36);
    expect(kpi.approved).toBe(366);
    expect(kpi.rejected).toBe(32);
    expect(kpi.this_week.approved).toBe(19);
  });

  it('adds reel KPI when the reels API is configured', async () => {
    const { isReelsApiConfigured } = jest.requireMock('@/lib/api/reels');
    isReelsApiConfigured.mockReturnValueOnce(true);

    const kpi = await fetchCombinedModerationKpi();
    expect(kpi.pending).toBe(38);
    expect(kpi.approved).toBe(371);
    expect(kpi.rejected).toBe(33);
    expect(kpi.this_week).toEqual({ pending: 2, approved: 21, rejected: 6 });
  });

  it('returns empty KPI when no APIs are configured', async () => {
    const { isBlogWpApiConfigured } = jest.requireMock(
      '@/lib/api/blog-moderation',
    );
    const { isArticlesApiConfigured } = jest.requireMock(
      '@/lib/api/articles',
    );
    isBlogWpApiConfigured.mockReturnValueOnce(false);
    isArticlesApiConfigured.mockReturnValueOnce(false);

    const kpi = await fetchCombinedModerationKpi();
    expect(kpi).toEqual(EMPTY_MODERATION_KPI);
  });
});
