import type { WrittenStoryCategoryTagsMap } from '@/data/written-story-form';
import type { ReelListItem } from '@/lib/api/reels';
import { parseTagNamesFromApi } from '@/lib/mappers/tag-fields';
import { firstString } from '@/lib/strings';

function categoryFromCategoriesField(item: ReelListItem): string {
  const raw = item.categories;
  if (!Array.isArray(raw) || raw.length === 0) return '';

  for (const entry of raw) {
    if (typeof entry === 'string') {
      const name = entry.trim();
      if (name) return name;
      continue;
    }
    if (entry && typeof entry === 'object') {
      const record = entry as { name?: unknown; category_name?: unknown };
      const name = firstString(
        typeof record.name === 'string' ? record.name : undefined,
        typeof record.category_name === 'string'
          ? record.category_name
          : undefined,
      );
      if (name) return name;
    }
  }
  return '';
}

/** Match a tag (or mis-stored category label) to its CDN parent category. */
export function findCategoryForTag(
  value: string,
  map: WrittenStoryCategoryTagsMap,
): string {
  const needle = value.trim().toLowerCase();
  if (!needle) return '';

  for (const category of Object.keys(map)) {
    if (category.trim().toLowerCase() === needle) return category;
  }

  for (const [category, tags] of Object.entries(map)) {
    if (
      tags.some((tag) => String(tag).trim().toLowerCase() === needle)
    ) {
      return category;
    }
  }
  return '';
}

/**
 * Resolve the CDN category label for My Stories / moderation.
 * Prefers real category fields — never displays tag names as the category.
 * When only tags are present, optionally maps the first tag → parent category
 * via `categories-tags.json`.
 */
export function resolveReelCategory(
  item: ReelListItem,
  categoryTagsMap?: WrittenStoryCategoryTagsMap,
): string {
  const direct = firstString(
    item.category_name,
    typeof item.category === 'string' ? item.category : undefined,
  );
  if (direct) return direct;

  const nested = item.category;
  if (nested && typeof nested === 'object' && !Array.isArray(nested)) {
    const name = (nested as { name?: unknown; category_name?: unknown }).name;
    const categoryName = (nested as { category_name?: unknown }).category_name;
    const fromNested = firstString(
      typeof name === 'string' ? name : undefined,
      typeof categoryName === 'string' ? categoryName : undefined,
    );
    if (fromNested) return fromNested;
  }

  const fromList = categoryFromCategoriesField(item);
  if (fromList) return fromList;

  if (!categoryTagsMap || Object.keys(categoryTagsMap).length === 0) {
    return '';
  }

  const tags = parseTagNamesFromApi({
    tag_name: typeof item.tag_name === 'string' ? item.tag_name : undefined,
    tags: item.tags ?? undefined,
  });
  for (const tag of tags) {
    const parent = findCategoryForTag(tag, categoryTagsMap);
    if (parent) return parent;
  }
  return '';
}
