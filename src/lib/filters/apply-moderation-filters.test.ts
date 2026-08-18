import {
  countModerationFilterSections,
  countModerationFilterSelections,
  matchesModerationFilters,
  matchesModerationTab,
} from '@/lib/filters/apply-moderation-filters';
import { samplePendingRow } from '@/fixtures/moderation';
import { EMPTY_MODERATION_FILTERS } from '@/data/moderation';

describe('matchesModerationTab', () => {
  it('matches all and specific content types', () => {
    expect(matchesModerationTab(samplePendingRow, 'all')).toBe(true);
    expect(matchesModerationTab(samplePendingRow, 'written')).toBe(true);
    expect(matchesModerationTab(samplePendingRow, 'article')).toBe(false);
    expect(matchesModerationTab(samplePendingRow, 'podcast')).toBe(false);
  });

  it('keeps articles on the Article tab only', () => {
    const articleRow = {
      ...samplePendingRow,
      id: 'article-1',
      contentType: 'article' as const,
      typeLabel: 'Article',
    };
    expect(matchesModerationTab(articleRow, 'article')).toBe(true);
    expect(matchesModerationTab(articleRow, 'written')).toBe(false);
    expect(matchesModerationTab(articleRow, 'all')).toBe(true);
    expect(matchesModerationTab(articleRow, 'podcast')).toBe(false);
  });
});

describe('matchesModerationFilters', () => {
  it('passes with empty filters', () => {
    expect(
      matchesModerationFilters(samplePendingRow, EMPTY_MODERATION_FILTERS),
    ).toBe(true);
  });

  it('filters by state, district, and user type', () => {
    expect(
      matchesModerationFilters(samplePendingRow, {
        ...EMPTY_MODERATION_FILTERS,
        states: ['DELHI'],
      }),
    ).toBe(true);
    expect(
      matchesModerationFilters(samplePendingRow, {
        ...EMPTY_MODERATION_FILTERS,
        // CDN / create-story title-case labels must match UPPERCASE row values.
        states: ['Delhi'],
      }),
    ).toBe(true);
    expect(
      matchesModerationFilters(samplePendingRow, {
        ...EMPTY_MODERATION_FILTERS,
        states: ['KERALA'],
      }),
    ).toBe(false);
    expect(
      matchesModerationFilters(samplePendingRow, {
        ...EMPTY_MODERATION_FILTERS,
        districts: ['New Delhi'],
      }),
    ).toBe(true);
    expect(
      matchesModerationFilters(samplePendingRow, {
        ...EMPTY_MODERATION_FILTERS,
        userTypes: ['Admin'],
      }),
    ).toBe(false);
  });

  it('filters by date range using dateIso', () => {
    expect(
      matchesModerationFilters(samplePendingRow, {
        ...EMPTY_MODERATION_FILTERS,
        dateFrom: '2026-07-01',
        dateTo: '2026-07-31',
      }),
    ).toBe(true);
    expect(
      matchesModerationFilters(samplePendingRow, {
        ...EMPTY_MODERATION_FILTERS,
        dateFrom: '2026-08-01',
      }),
    ).toBe(false);
  });

  it('excludes rows without dates when date filter is active', () => {
    expect(
      matchesModerationFilters(
        { ...samplePendingRow, dateIso: undefined, dateLabel: '—' },
        { ...EMPTY_MODERATION_FILTERS, dateFrom: '2026-07-01' },
      ),
    ).toBe(false);
  });

  it('filters by username on submittedBy', () => {
    expect(
      matchesModerationFilters(samplePendingRow, {
        ...EMPTY_MODERATION_FILTERS,
        userName: 'Sneha',
      }),
    ).toBe(true);
    expect(
      matchesModerationFilters(samplePendingRow, {
        ...EMPTY_MODERATION_FILTERS,
        userName: 'Unknown',
      }),
    ).toBe(false);
  });
});

describe('countModerationFilterSelections', () => {
  it('counts active filter sections for UI badge', () => {
    expect(countModerationFilterSelections(EMPTY_MODERATION_FILTERS)).toBe(0);
    expect(
      countModerationFilterSelections({
        ...EMPTY_MODERATION_FILTERS,
        dateFrom: '2026-07-01',
        states: ['DELHI'],
        userName: 'Sneha',
      }),
    ).toBe(3);
  });
});

describe('countModerationFilterSections', () => {
  it('returns section counts', () => {
    const counts = countModerationFilterSections({
      ...EMPTY_MODERATION_FILTERS,
      states: ['A', 'B'],
      districts: ['X'],
      userTypes: [],
      userName: 'Sneha',
      mbpId: 'MBP123',
      dateTo: '2026-07-20',
    });
    expect(counts.state).toBe(2);
    expect(counts.district).toBe(1);
    expect(counts.userType).toBe(0);
    expect(counts.userName).toBe(1);
    expect(counts.mbpId).toBe(1);
    expect(counts.dateRange).toBe(1);
  });
});
