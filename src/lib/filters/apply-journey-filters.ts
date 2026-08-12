import type { BlogStoryCard } from '@/types/blog';
import type { JourneyItem } from '@/data/journeys';
import {
  hasActiveJourneyFilters,
  parseJourneyDate,
  SHOW_JOURNEY_FILTER_TAGS,
  type JourneyFiltersState,
} from '@/data/journey-filters';

type FilterableItem = {
  location?: string;
  tag?: string;
  tags?: string[];
  date?: string;
  category?: string;
};

function matchesLocation(
  location: string | undefined,
  selected: string[],
): boolean {
  if (selected.length === 0) return true;
  if (!location?.trim()) return false;
  const normalized = location.toLowerCase();
  return selected.some(
    (value) =>
      normalized.includes(value.toLowerCase()) ||
      value.toLowerCase().includes(normalized),
  );
}

function matchesCategories(
  item: FilterableItem,
  categories: string[],
): boolean {
  if (categories.length === 0) return true;
  const values = [item.tag, item.category, ...(item.tags ?? [])]
    .filter(Boolean)
    .map((value) => value!.toLowerCase());
  if (values.length === 0) return false;
  return categories.some((category) =>
    values.some(
      (value) =>
        value.includes(category.toLowerCase()) ||
        category.toLowerCase().includes(value),
    ),
  );
}

function matchesTags(item: FilterableItem, tags: string[]): boolean {
  if (tags.length === 0) return true;
  const values = [item.tag, ...(item.tags ?? [])]
    .filter(Boolean)
    .map((value) => value!.toLowerCase());
  if (values.length === 0) return false;
  return tags.some((tag) =>
    values.some(
      (value) =>
        value.includes(tag.toLowerCase()) || tag.toLowerCase().includes(value),
    ),
  );
}

function matchesDateRange(
  date: string | undefined,
  dateFrom: string,
  dateTo: string,
): boolean {
  if (!dateFrom && !dateTo) return true;
  const timestamp = parseJourneyDate(date);
  if (timestamp === null) return false;

  if (dateFrom) {
    const from = Date.parse(dateFrom);
    if (!Number.isNaN(from) && timestamp < from) return false;
  }

  if (dateTo) {
    const to = Date.parse(dateTo);
    if (!Number.isNaN(to)) {
      const endOfDay = to + 24 * 60 * 60 * 1000 - 1;
      if (timestamp > endOfDay) return false;
    }
  }

  return true;
}

export function matchesJourneyFilters(
  item: FilterableItem,
  filters: JourneyFiltersState,
): boolean {
  if (!hasActiveJourneyFilters(filters)) return true;

  return (
    matchesLocation(item.location, filters.states) &&
    matchesLocation(item.location, filters.districts) &&
    matchesCategories(item, filters.categories) &&
    (!SHOW_JOURNEY_FILTER_TAGS || matchesTags(item, filters.tags)) &&
    matchesDateRange(item.date, filters.dateFrom, filters.dateTo)
  );
}

export function filterBlogStories(
  stories: BlogStoryCard[],
  filters: JourneyFiltersState,
): BlogStoryCard[] {
  if (!hasActiveJourneyFilters(filters)) return stories;
  return stories.filter((story) =>
    matchesJourneyFilters(
      {
        location: story.location,
        tag: story.tag,
        date: story.date,
      },
      filters,
    ),
  );
}

export function filterJourneyItems(
  items: JourneyItem[],
  filters: JourneyFiltersState,
): JourneyItem[] {
  if (!hasActiveJourneyFilters(filters)) return items;
  return items.filter((item) => matchesJourneyFilters(item, filters));
}
