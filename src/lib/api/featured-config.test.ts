import {
  FEATURED_DEFAULT_CATEGORY,
  featuredDateRangeFromVisibleDays,
  toFeaturedDateString,
} from './featured-config';

describe('featured-config', () => {
  it('exposes the youth category constant', () => {
    expect(FEATURED_DEFAULT_CATEGORY).toBe('youth');
  });

  it('formats local YYYY-MM-DD dates', () => {
    expect(toFeaturedDateString(new Date('2026-07-20T12:00:00'))).toMatch(
      /^\d{4}-\d{2}-\d{2}$/,
    );
  });

  it('builds from/to range from visible days', () => {
    const range = featuredDateRangeFromVisibleDays(30);
    expect(range.from_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(range.to_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(range.to_date >= range.from_date).toBe(true);
  });
});
