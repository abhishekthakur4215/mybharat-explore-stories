import {
  countJourneyFilterSelections,
  EMPTY_JOURNEY_FILTERS,
  hasActiveJourneyFilters,
  parseJourneyDate,
  SHOW_JOURNEY_FILTER_TAGS,
  JOURNEY_FILTER_SECTIONS,
} from '@/data/journey-filters';

describe('journey-filters helpers', () => {
  it('detects active filters', () => {
    expect(hasActiveJourneyFilters(EMPTY_JOURNEY_FILTERS)).toBe(false);
    expect(
      hasActiveJourneyFilters({
        ...EMPTY_JOURNEY_FILTERS,
        states: ['Delhi'],
      }),
    ).toBe(true);
  });

  it('hides Tags section when SHOW_JOURNEY_FILTER_TAGS is false', () => {
    const hasTags = JOURNEY_FILTER_SECTIONS.some(
      (section) => section.key === 'tags',
    );
    expect(hasTags).toBe(SHOW_JOURNEY_FILTER_TAGS);
  });

  it('counts selections including date range as one', () => {
    const counts = countJourneyFilterSelections({
      ...EMPTY_JOURNEY_FILTERS,
      tags: ['a', 'b'],
      dateFrom: '2026-01-01',
      dateTo: '2026-02-01',
    });
    expect(counts.tags).toBe(SHOW_JOURNEY_FILTER_TAGS ? 2 : 0);
    expect(counts.dateRange).toBe(1);
  });

  it('parses display and ISO dates', () => {
    expect(parseJourneyDate('15 July, 2026')).not.toBeNull();
    expect(parseJourneyDate('2026-07-15')).not.toBeNull();
    expect(parseJourneyDate('')).toBeNull();
    expect(parseJourneyDate('not a date')).toBeNull();
    // Date.parse fails; custom day-month-year parser still runs
    expect(parseJourneyDate('32 July 2026')).not.toBeNull();
    expect(parseJourneyDate('15 Xxxember 2026')).toBeNull();
  });
});
