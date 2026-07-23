import Cookies from 'js-cookie';

import {
  fetchModerationWeekCounts,
  fetchWrittenModerationWeekCount,
  formatModerationWeekDelta,
  getModerationWeekStartDate,
  isPostedOnOrAfter,
} from '@/lib/moderation/week-stats';

describe('week-stats helpers', () => {
  beforeEach(() => {
    Cookies.set('token', 'week-token');
  });

  afterEach(() => {
    Cookies.remove('token');
  });

  it('formats non-negative week deltas', () => {
    expect(formatModerationWeekDelta(5)).toBe('+5');
    expect(formatModerationWeekDelta(-2)).toBe('+0');
  });

  it('returns YYYY-MM-DD week start', () => {
    expect(getModerationWeekStartDate(7)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('compares posted dates on or after start', () => {
    expect(isPostedOnOrAfter('2026-07-15', '2026-07-10')).toBe(true);
    expect(isPostedOnOrAfter('2026-07-09', '2026-07-10')).toBe(false);
    expect(isPostedOnOrAfter(undefined, '2026-07-10')).toBe(false);
    expect(isPostedOnOrAfter('not-a-date', '2026-07-10')).toBe(false);
    expect(isPostedOnOrAfter('2026-07-15T12:00:00Z', '2026-07-10')).toBe(true);
  });

  it('counts pending rows posted this week via API', async () => {
    const count = await fetchWrittenModerationWeekCount('pending', { days: 3650 });
    expect(count).toBeGreaterThanOrEqual(0);
  });

  it('aggregates week counts for all queues', async () => {
    const counts = await fetchModerationWeekCounts({ days: 3650 });
    expect(counts).toEqual(
      expect.objectContaining({
        pending: expect.any(Number),
        approved: expect.any(Number),
        rejected: expect.any(Number),
      }),
    );
  });
});
