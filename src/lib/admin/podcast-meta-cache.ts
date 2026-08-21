'use client';

export type PodcastMetaCacheEntry = {
  category?: string;
  authorName?: string;
  /** Uploaded cover URL — used when public AJAX only ships YouTube posters. */
  thumbnailUrl?: string;
  /** Form save with no thumbnail — listing should use PODCAST_FALLBACK_IMAGE. */
  useDefaultCover?: boolean;
};

const STORAGE_KEY = 'ss-podcast-meta-v1';

function canUseStorage(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

function readAll(): Record<string, PodcastMetaCacheEntry> {
  if (!canUseStorage()) return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, PodcastMetaCacheEntry>)
      : {};
  } catch {
    return {};
  }
}

function writeAll(map: Record<string, PodcastMetaCacheEntry>): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore quota / private mode failures.
  }
}

function normalizeKey(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

/** Persist category/author/cover when list/AJAX omit those fields. */
export function writePodcastMetaCache(
  keys: Array<string | number | null | undefined>,
  entry: PodcastMetaCacheEntry,
): void {
  const category = entry.category?.trim();
  const authorName = entry.authorName?.trim();
  const thumbnailUrl = entry.thumbnailUrl?.trim();
  const useDefaultCover = entry.useDefaultCover === true;
  if (!category && !authorName && !thumbnailUrl && !useDefaultCover) return;

  const map = readAll();
  const patch: PodcastMetaCacheEntry = {
    ...(category ? { category } : {}),
    ...(authorName ? { authorName } : {}),
    ...(thumbnailUrl
      ? { thumbnailUrl, useDefaultCover: false }
      : useDefaultCover
        ? { useDefaultCover: true, thumbnailUrl: undefined }
        : {}),
  };

  for (const key of keys) {
    const normalized = normalizeKey(String(key ?? ''));
    if (!normalized) continue;
    map[normalized] = { ...map[normalized], ...patch };
  }
  writeAll(map);
}

export function readPodcastMetaCache(
  keys: Array<string | number | null | undefined>,
): PodcastMetaCacheEntry | null {
  const map = readAll();
  for (const key of keys) {
    const normalized = normalizeKey(String(key ?? ''));
    if (!normalized) continue;
    const hit = map[normalized];
    if (hit?.category || hit?.authorName || hit?.thumbnailUrl || hit?.useDefaultCover) {
      return hit;
    }
  }
  return null;
}
