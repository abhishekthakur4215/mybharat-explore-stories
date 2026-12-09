import type { AdminStoryRow } from '@/data/admin-stories';
import { JOURNEY_STORIES } from '@/data/journeys';
import { buildModerationReviewHref } from '@/lib/api/moderation';
import { formatIstAdminDateOnly } from '@/lib/datetime/ist';
import {
  MAX_GALLERY_MORE_POSTS,
  type GalleryDetailContent,
} from '@/lib/gallery-detail';
import {
  MAX_MORE_VIDEOS,
  type VideoDetailContent,
} from '@/lib/video-detail';
import type { DetailPageContent } from '@/types/detail';
import type {
  ModerationQueue,
  ModerationSubmissionRow,
  ModerationUserType,
} from '@/types/moderation';
import { getCdnAssetUrl } from '@/utils/cdn';

const MEDIA_STORE_KEY = 'mybharat_media_items_v1';

export type StoredMediaFile = {
  id: string;
  name: string;
  sizeLabel: string;
  previewUrl?: string;
};

export type StoredMediaStatus =
  | 'Draft'
  | 'Pending'
  | 'Published'
  | 'Unpublished'
  | 'Rejected';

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

/** Updates moderation status for one browser-local Media item. */
export function updateStoredMediaStatus(
  id: string,
  status: StoredMediaStatus,
): boolean {
  const item = getStoredMediaItem(id);
  if (!item) return false;
  saveStoredMediaItem({ ...item, status });
  return true;
}

function mediaUserType(value: string): ModerationUserType {
  const normalized = value.toLowerCase();
  if (normalized.includes('admin')) return 'Admin';
  if (normalized.includes('volunteer') || normalized.includes('partner')) {
    return 'Volunteer';
  }
  return 'Youth';
}

/** Maps a browser-local Media item into a moderation queue row. */
export function mapStoredMediaToModerationRow(
  item: StoredMediaItem,
  queue: Extract<ModerationQueue, 'pending' | 'approved'>,
): ModerationSubmissionRow {
  const dateSource = item.publishDate || new Date(item.createdAtMs).toISOString();
  const statusDisplay =
    item.status === 'Published'
      ? 'Approved'
      : item.status === 'Unpublished'
        ? 'Unpublished'
        : item.status;

  return {
    id: `media-${item.id}`,
    sourceId: item.id,
    title: item.title.trim() || 'Untitled Media',
    contentType: 'media',
    typeLabel: 'Media',
    submittedBy:
      item.videoCreatorName?.trim() || item.creatorName.trim() || 'MY Bharat',
    userType: mediaUserType(item.creatorType),
    state: '—',
    district: '—',
    dateLabel: formatIstAdminDateOnly(dateSource) || '—',
    dateIso: item.publishDate || undefined,
    queue,
    published: item.status === 'Published',
    statusDisplay,
    reviewHref: buildModerationReviewHref('media', item.id),
    views: '—',
    likes: '—',
  };
}

/** Maps a stored Media item into a My Stories table row. */
export function mapStoredMediaToAdminStoryRow(
  item: StoredMediaItem,
): AdminStoryRow {
  const dateSource = item.publishDate || new Date(item.createdAtMs).toISOString();
  return {
    id: item.id,
    mediaType: item.mediaType ?? 'image_gallery',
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

function isUsableMediaSrc(value?: string): value is string {
  if (!value) return false;
  const trimmed = value.trim();
  return (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('/')
  );
}

function resolveMediaDetailTags(item: StoredMediaItem): string[] {
  const combined = [...item.categories, ...(item.tags ?? [])]
    .map((entry) => entry.trim())
    .filter(Boolean);
  const unique = Array.from(new Set(combined));
  return unique.length > 0 ? unique.slice(0, 3) : ['Volunteering'];
}

function resolveMediaDetailLocation(item: StoredMediaItem): string {
  const explicit = item.creatorLocation?.trim();
  if (explicit) return explicit;
  const parts = [item.district, item.state]
    .map((part) => part.trim())
    .filter((part) => Boolean(part) && !/^\d+$/.test(part));
  return parts.join(', ') || 'India';
}

const FALLBACK_GALLERY_IMAGES = [
  'journeys/gallery-1.jpg',
  'journeys/gallery-2.jpg',
  'journeys/gallery-3.jpg',
  'journeys/gallery-4.jpg',
] as const;

/** Maps a stored Image Gallery Media item into a Gallery detail page payload. */
export function mapStoredMediaToGalleryDetail(
  item: StoredMediaItem,
): GalleryDetailContent {
  const title = item.title.trim() || 'Untitled Media';
  const description = item.description.trim() || title;
  const dateSource =
    item.publishDate || new Date(item.createdAtMs).toISOString();
  const photos =
    item.files.length > 0
      ? item.files.map((file, index) => ({
          id: file.id,
          imageSrc: isUsableMediaSrc(file.previewUrl)
            ? file.previewUrl
            : getCdnAssetUrl(
                FALLBACK_GALLERY_IMAGES[index % FALLBACK_GALLERY_IMAGES.length],
              ),
          imageAlt: file.name || title,
          caption: description,
        }))
      : [
          {
            id: `${item.id}-cover`,
            imageSrc: getCdnAssetUrl(FALLBACK_GALLERY_IMAGES[0]),
            imageAlt: title,
            caption: description,
          },
        ];

  return {
    id: item.id,
    tags: resolveMediaDetailTags(item),
    title,
    description,
    author: item.creatorName.trim() || 'MY Bharat',
    location: resolveMediaDetailLocation(item),
    date: formatIstAdminDateOnly(dateSource) || '—',
    views: ' ',
    likes: '0 Likes',
    photos,
    morePosts: JOURNEY_STORIES.gallery.slice(0, MAX_GALLERY_MORE_POSTS),
  };
}

/** Maps a stored Video Media item into a Video detail page payload. */
export function mapStoredMediaToVideoDetail(
  item: StoredMediaItem,
): VideoDetailContent {
  const title = item.title.trim() || 'Untitled Media';
  const description = item.description.trim() || title;
  const dateSource =
    item.publishDate || new Date(item.createdAtMs).toISOString();
  const videoSrc =
    item.videoSource === 'url'
      ? item.videoUrl?.trim() || undefined
      : isUsableMediaSrc(item.videoFiles?.[0]?.previewUrl)
        ? item.videoFiles?.[0]?.previewUrl
        : undefined;

  return {
    id: item.id,
    tags: resolveMediaDetailTags(item),
    title,
    description,
    author: item.videoCreatorName?.trim() || item.creatorName.trim() || 'MY Bharat',
    location: resolveMediaDetailLocation(item),
    date: formatIstAdminDateOnly(dateSource) || '—',
    views: ' ',
    likes: '0 Likes',
    imageSrc: getCdnAssetUrl('journeys/video-1.jpg'),
    imageAlt: title,
    videoSrc,
    aboutParagraphs: [description],
    moreVideos: JOURNEY_STORIES.videos.slice(0, MAX_MORE_VIDEOS),
  };
}

/** Adapts a browser-local Media item for the moderation preview component. */
export function mapStoredMediaToReviewDetail(
  item: StoredMediaItem,
): DetailPageContent {
  if ((item.mediaType ?? 'image_gallery') === 'video_gallery') {
    const detail = mapStoredMediaToVideoDetail(item);
    return {
      id: detail.id,
      type: 'podcast',
      typeLabel: 'Media',
      tag: detail.tags[0] ?? 'Media',
      tags: detail.tags,
      title: detail.title,
      description: detail.description,
      body: detail.aboutParagraphs,
      author: detail.author,
      location: detail.location,
      date: detail.date,
      likes: detail.likes,
      views: detail.views,
      duration: detail.duration,
      imageSrc: detail.imageSrc,
      imageAlt: detail.imageAlt,
      heroMediaType: 'video',
      relatedIds: [],
      videoSrc: detail.videoSrc,
      videoType:
        detail.videoSrc && /\.(mp4|mov|webm|m4v|ogg)(\?|$)/i.test(detail.videoSrc)
          ? 'file'
          : detail.videoSrc
            ? 'link'
            : undefined,
    };
  }

  const detail = mapStoredMediaToGalleryDetail(item);
  const firstPhoto = detail.photos[0];
  return {
    id: detail.id,
    type: 'story',
    typeLabel: 'Media',
    tag: detail.tags[0] ?? 'Media',
    tags: detail.tags,
    title: detail.title,
    description: detail.description,
    body: [detail.description],
    author: detail.author,
    location: detail.location,
    date: detail.date,
    likes: detail.likes,
    views: detail.views,
    imageSrc: firstPhoto?.imageSrc ?? '',
    imageAlt: firstPhoto?.imageAlt ?? detail.title,
    heroMediaType: 'image',
    relatedIds: [],
  };
}
