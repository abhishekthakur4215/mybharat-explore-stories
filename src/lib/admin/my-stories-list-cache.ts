import type { AdminStoryRow } from '@/data/admin-stories';
import type { MyStoriesTypeParam } from '@/lib/admin/my-stories-type';

export type MyStoriesListCacheFilters = {
  category: string[];
  status: string[];
  dateFrom: string;
  dateTo: string;
};

export type MyStoriesListSnapshot = {
  rows: AdminStoryRow[];
  listTotal: number;
};

export type MyStoriesListCacheKeyInput = {
  type: MyStoriesTypeParam;
  page: number;
  pageSize: number;
  filters: MyStoriesListCacheFilters;
  authorUserId: string;
};

const listCache = new Map<string, MyStoriesListSnapshot>();
const staleTypes = new Set<MyStoriesTypeParam>();

function stableJoin(values: readonly string[]): string {
  return [...values].sort().join('\u001f');
}

/**
 * Bump when list fetch semantics change so in-memory snapshots from a prior
 * broken auth path (e.g. Bearer → empty/public fallback) are not reused.
 */
const LIST_CACHE_REVISION = 'v12-filter-toggle-race';

/** Deterministic cache key for a list query snapshot. */
export function buildMyStoriesListCacheKey(
  input: MyStoriesListCacheKeyInput,
): string {
  const { type, page, pageSize, filters, authorUserId } = input;
  return [
    LIST_CACHE_REVISION,
    type,
    String(page),
    String(pageSize),
    authorUserId,
    stableJoin(filters.category),
    stableJoin(filters.status),
    filters.dateFrom,
    filters.dateTo,
  ].join('|');
}

export function readMyStoriesListCache(
  key: string,
): MyStoriesListSnapshot | null {
  return listCache.get(key) ?? null;
}

export function writeMyStoriesListCache(
  key: string,
  snapshot: MyStoriesListSnapshot,
): void {
  listCache.set(key, snapshot);
}

/** Mark one or all content types stale so the next load refetches. */
export function invalidateMyStoriesListCache(
  type?: MyStoriesTypeParam,
): void {
  if (type) {
    staleTypes.add(type);
    for (const key of listCache.keys()) {
      // Keys are `revision|type|…` (legacy keys may start with `type|`).
      if (
        key.startsWith(`${type}|`) ||
        key.includes(`|${type}|`)
      ) {
        listCache.delete(key);
      }
    }
    return;
  }

  staleTypes.add('article');
  staleTypes.add('written');
  staleTypes.add('podcast');
  staleTypes.add('reel');
  staleTypes.add('media');
  staleTypes.add('image-gallery');
  staleTypes.add('video');
  listCache.clear();
}

export function isMyStoriesListCacheStale(type: MyStoriesTypeParam): boolean {
  return staleTypes.has(type);
}

/** Clear stale flag after a successful fetch for that type. */
export function clearMyStoriesListCacheStale(type: MyStoriesTypeParam): void {
  staleTypes.delete(type);
}

/** Test helper — reset module cache state. */
export function resetMyStoriesListCacheForTests(): void {
  listCache.clear();
  staleTypes.clear();
}
