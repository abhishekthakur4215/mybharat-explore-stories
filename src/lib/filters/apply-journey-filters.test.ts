import {
  filterBlogStories,
  filterJourneyItems,
  matchesJourneyFilters,
} from '@/lib/filters/apply-journey-filters';
import {
  EMPTY_JOURNEY_FILTERS,
  SHOW_JOURNEY_FILTER_TAGS,
  type JourneyFiltersState,
} from '@/data/journey-filters';
import type { BlogStoryCard } from '@/types/blog';

const story: BlogStoryCard = {
  id: '1',
  tag: 'Volunteering',
  title: 'Story',
  description: 'Desc',
  author: 'A',
  date: '15 July 2026',
  imageSrc: '/a.jpg',
  imageAlt: 'Story',
  location: 'Pune, Maharashtra',
  href: '/stories/1',
};

describe('matchesJourneyFilters', () => {
  it('returns true when no filters active', () => {
    expect(matchesJourneyFilters(story, EMPTY_JOURNEY_FILTERS)).toBe(true);
  });

  it('matches location and category', () => {
    const filters: JourneyFiltersState = {
      ...EMPTY_JOURNEY_FILTERS,
      states: ['Maharashtra'],
      categories: ['Volunteering'],
    };
    expect(matchesJourneyFilters(story, filters)).toBe(true);
    expect(
      matchesJourneyFilters(story, {
        ...EMPTY_JOURNEY_FILTERS,
        states: ['Kerala'],
      }),
    ).toBe(false);
  });
});

describe('filterBlogStories / filterJourneyItems', () => {
  it('returns original list when filters empty', () => {
    expect(filterBlogStories([story], EMPTY_JOURNEY_FILTERS)).toEqual([story]);
  });

  it('filters journey items by tag when tag filter is enabled', () => {
    const items = [
      {
        id: 'j1',
        title: 'J',
        description: 'd',
        imageSrc: '/x.jpg',
        imageAlt: 'x',
        tag: 'Health',
        location: 'Delhi',
        date: '2026-07-01',
        author: 'A',
        likes: '10',
        href: '#',
      },
    ];
    if (!SHOW_JOURNEY_FILTER_TAGS) {
      expect(
        filterJourneyItems(items, {
          ...EMPTY_JOURNEY_FILTERS,
          tags: ['Health'],
        }),
      ).toHaveLength(1);
      expect(
        filterJourneyItems(items, {
          ...EMPTY_JOURNEY_FILTERS,
          tags: ['Sports'],
        }),
      ).toHaveLength(1);
      return;
    }
    expect(
      filterJourneyItems(items, {
        ...EMPTY_JOURNEY_FILTERS,
        tags: ['Health'],
      }),
    ).toHaveLength(1);
    expect(
      filterJourneyItems(items, {
        ...EMPTY_JOURNEY_FILTERS,
        tags: ['Sports'],
      }),
    ).toHaveLength(0);
  });

  it('applies date range and rejects items without parseable dates', () => {
    expect(
      filterBlogStories([story], {
        ...EMPTY_JOURNEY_FILTERS,
        dateFrom: '2026-07-01',
        dateTo: '2026-07-31',
      }),
    ).toHaveLength(1);

    expect(
      matchesJourneyFilters(
        { ...story, date: undefined },
        { ...EMPTY_JOURNEY_FILTERS, dateFrom: '2026-07-01' },
      ),
    ).toBe(false);

    expect(
      matchesJourneyFilters(story, {
        ...EMPTY_JOURNEY_FILTERS,
        dateFrom: '2026-08-01',
      }),
    ).toBe(false);

    expect(
      matchesJourneyFilters(
        { tag: undefined, tags: undefined, location: 'Goa' },
        { ...EMPTY_JOURNEY_FILTERS, categories: ['Health'] },
      ),
    ).toBe(false);
  });
});
