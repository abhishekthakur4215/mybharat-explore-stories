import { COMMON_CDN_BASE_URL } from '@/constants/constants';
import { fetchWithTimeout } from '@/lib/fetch-with-timeout';
import {
  EMPTY_WRITTEN_STORY_CATEGORY_TAGS,
  type WrittenStoryCategoryTagsMap,
} from '@/data/written-story-form';
import type { WrittenStoryCategoriesResponse } from '@/types/written-story-categories';

// --- Config ---

/**
 * CDN master for Create Written Story category → tags.
 * Live: `{COMMON_CDN_BASE_URL}/mybharat/assets/MYBharat_json/categories-tags.json`
 */

const CDN_BASE = (COMMON_CDN_BASE_URL || 'https://cdn-beta.mybharats.in').replace(
  /\/$/,
  '',
);

export const WRITTEN_STORY_CATEGORIES_PATH =
  '/mybharat/assets/MYBharat_json/categories-tags.json';

export const WRITTEN_STORY_CATEGORIES_URL = `${CDN_BASE}${WRITTEN_STORY_CATEGORIES_PATH}`;

export const WRITTEN_STORY_CATEGORIES_REVALIDATE_SECONDS = Number(
  process.env.WRITTEN_STORY_CATEGORIES_REVALIDATE_SECONDS ?? 300,
);

let cachedCategoryTagsMap: WrittenStoryCategoryTagsMap | null = null;
let inflightCategoryTagsMap: Promise<WrittenStoryCategoryTagsMap> | null =
  null;

// --- Server API ---

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

/** Normalize CDN JSON into category → tags map. */
export function parseWrittenStoryCategories(
  payload: unknown,
): WrittenStoryCategoryTagsMap | null {
  if (!payload || typeof payload !== 'object') return null;

  const root = payload as WrittenStoryCategoriesResponse;
  const list = Array.isArray(root.categories) ? root.categories : null;
  if (!list || list.length === 0) return null;

  const map: WrittenStoryCategoryTagsMap = {};
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const name = isNonEmptyString(item.name) ? item.name.trim() : '';
    if (!name) continue;
    const tags = Array.isArray(item.tags)
      ? item.tags.filter(isNonEmptyString).map((tag) => tag.trim())
      : [];
    map[name] = tags;
  }

  return Object.keys(map).length > 0 ? map : null;
}

export async function fetchWrittenStoryCategoriesFromCdn(): Promise<WrittenStoryCategoryTagsMap> {
  const response = await fetchWithTimeout(WRITTEN_STORY_CATEGORIES_URL, {
    next: { revalidate: WRITTEN_STORY_CATEGORIES_REVALIDATE_SECONDS },
  });

  if (!response.ok) {
    throw new Error(
      `Written story categories request failed with status ${response.status}`,
    );
  }

  const json: unknown = await response.json();
  const parsed = parseWrittenStoryCategories(json);
  if (!parsed) {
    throw new Error('Written story categories JSON is empty or invalid');
  }
  return parsed;
}

/**
 * Fetch categories and tags map from CDN.
 */
export async function getWrittenStoryCategoryTagsMap(): Promise<WrittenStoryCategoryTagsMap> {
  if (cachedCategoryTagsMap) {
    return cachedCategoryTagsMap;
  }

  if (!inflightCategoryTagsMap) {
    inflightCategoryTagsMap = fetchWrittenStoryCategoriesFromCdn()
      .then((map) => {
        cachedCategoryTagsMap = map;
        return map;
      })
      .catch((error) => {
        console.warn(
          '[written-story-categories] CDN fetch failed:',
          error,
        );
        const fallback = { ...EMPTY_WRITTEN_STORY_CATEGORY_TAGS };
        cachedCategoryTagsMap = fallback;
        return fallback;
      })
      .finally(() => {
        inflightCategoryTagsMap = null;
      });
  }

  return inflightCategoryTagsMap;
}

/** Test-only: clear in-memory category cache between test cases. */
export function resetWrittenStoryCategoriesCacheForTests(): void {
  cachedCategoryTagsMap = null;
  inflightCategoryTagsMap = null;
}

/** Category names only (e.g. My Stories filter dropdown). */
export async function getWrittenStoryCategoryNames(): Promise<string[]> {
  const map = await getWrittenStoryCategoryTagsMap();
  return Object.keys(map);
}

/** Unique tags for one or more selected categories. */
export function listWrittenStoryTagsForCategories(
  map: WrittenStoryCategoryTagsMap,
  categories: readonly string[],
): string[] {
  if (categories.length === 0) return [];
  const unique = new Set<string>();
  for (const category of categories) {
    for (const tag of map[category] ?? []) {
      const trimmed = tag.trim();
      if (trimmed) unique.add(trimmed);
    }
  }
  return Array.from(unique).sort((a, b) => a.localeCompare(b));
}

/** Unique tags across all categories (e.g. Journeys filter Tags list). */
export function listWrittenStoryTagsFromMap(
  map: WrittenStoryCategoryTagsMap,
): string[] {
  return listWrittenStoryTagsForCategories(map, Object.keys(map));
}

export async function getWrittenStoryAllTags(): Promise<string[]> {
  const map = await getWrittenStoryCategoryTagsMap();
  return listWrittenStoryTagsFromMap(map);
}
