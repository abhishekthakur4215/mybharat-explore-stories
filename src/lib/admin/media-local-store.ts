import type { AdminStoryRow } from '@/data/admin-stories';
import { formatIstAdminDateOnly } from '@/lib/datetime/ist';

const MEDIA_STORE_KEY = 'mybharat_media_items_v1';

export type StoredMediaFile = {
  id: string;
  name: string;
  sizeLabel: string;
};

export type StoredMediaStatus = 'Draft' | 'Pending';

export type StoredMediaType = 'image_gallery' | 'video_gallery';
export type StoredVideoSource = 'file' | 'url';

export type StoredMediaItem = {
  id: string;
  mediaType?: StoredMediaType;
  title: string;
  description: string;
  categories: string[];
  tags?: string[];
  files: StoredMediaFile[];
  videoSource?: StoredVideoSource;
  videoFiles?: StoredMediaFile[];
  videoUrl?: string;
  videoCreatorName?: string;
  videoCreatorType?: string;
  creatorLocation?: string;
  creatorImageName?: string;
  creatorName: string;
  creatorType: string;
  state: string;
  district: string;
  publishDate: string;
  status: StoredMediaStatus;
  createdAtMs: number;
  authorUserId: string;
};

export type SaveStoredMediaInput = Omit<
  StoredMediaItem,
  'id' | 'createdAtMs'
> & {
  id?: string;
};

function canUseLocalStorage(): boolean {
  return typeof window !== 'undefined' && typeof localStorage !== 'undefined';
}

function readAllItems(): StoredMediaItem[] {
  if (!canUseLocalStorage()) return [];
  try {
    const raw = localStorage.getItem(MEDIA_STORE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as StoredMediaItem[]) : [];
  } catch {
    return [];
  }
}

function writeAllItems(items: StoredMediaItem[]): void {
  if (!canUseLocalStorage()) return;
  try {
    localStorage.setItem(MEDIA_STORE_KEY, JSON.stringify(items));
  } catch {
    // Quota / private mode — ignore.
  }
}

function nextMediaId(): string {
  return `media-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

/** Lists stored Media items for `authorUserId` (newest first). */
export function listStoredMediaItems(authorUserId?: string): StoredMediaItem[] {
  const all = readAllItems();
  const filtered = authorUserId
    ? all.filter((item) => !item.authorUserId || item.authorUserId === authorUserId)
    : all;
  return [...filtered].sort((a, b) => b.createdAtMs - a.createdAtMs);
}

/** Reads a single stored Media item by id. */
export function getStoredMediaItem(id: string): StoredMediaItem | null {
  const target = id.trim();
  if (!target) return null;
  return readAllItems().find((item) => item.id === target) ?? null;
}

/** Creates or updates a Media item in local storage. */
export function saveStoredMediaItem(
  input: SaveStoredMediaInput,
): StoredMediaItem {
  const items = readAllItems();
  const existingIndex = input.id
    ? items.findIndex((item) => item.id === input.id)
    : -1;
  const now = Date.now();
  const record: StoredMediaItem = {
    ...input,
    id: existingIndex >= 0 ? items[existingIndex].id : input.id || nextMediaId(),
    createdAtMs:
      existingIndex >= 0 ? items[existingIndex].createdAtMs : now,
  };

  if (existingIndex >= 0) {
    items[existingIndex] = record;
  } else {
    items.unshift(record);
  }
  writeAllItems(items);
  return record;
}

/** Maps a stored Media item into a My Stories table row. */
export function mapStoredMediaToAdminStoryRow(
  item: StoredMediaItem,
): AdminStoryRow {
  const dateSource = item.publishDate || new Date(item.createdAtMs).toISOString();
  return {
    id: item.id,
    title: item.title.trim() || 'Untitled Media',
    type: 'Media',
    category: item.categories[0] || '—',
    createdBy: item.creatorName.trim() || 'MY Bharat',
    dateCreated: formatIstAdminDateOnly(dateSource) || '—',
    createdAtMs: item.createdAtMs,
    status: item.status,
    views: '—',
    likes: '—',
  };
}
