import type { AdminStoryRow } from '@/data/admin-stories';
import {
  buildArticleEditHref,
  buildMediaEditHref,
  buildPodcastEditHref,
  buildReelEditHref,
  buildWrittenStoryEditHref,
  resolveAdminWrittenStoryBlogId,
} from '@/lib/admin/edit-hrefs';
import type { MyStoriesTypeParam } from '@/lib/admin/my-stories-type';

export type MyStoriesActionToast = {
  message: string;
  type: 'success' | 'error';
};

const APP_AUTHORED_MY_STORIES_MESSAGES = new Set([
  'Article saved as draft successfully.',
  'Blog saved as draft successfully.',
  'Podcast saved as draft successfully.',
  'Reel saved as draft successfully.',
  'Media saved as draft successfully.',
  'Article submitted for review successfully.',
  'Blog submitted for review successfully.',
  'Podcast submitted for review successfully.',
  'Reel submitted for review successfully.',
  'Media submitted for review successfully.',
]);

function defaultSavedMessage(type: MyStoriesTypeParam): string {
  if (type === 'article') return 'Article saved successfully.';
  if (type === 'podcast') return 'Podcast saved successfully.';
  if (type === 'reel') return 'Reel saved successfully.';
  if (
    type === 'media' ||
    type === 'image-gallery' ||
    type === 'video'
  ) {
    return 'Media saved successfully.';
  }
  return 'Blog saved successfully.';
}

function defaultDraftMessage(type: MyStoriesTypeParam): string {
  if (type === 'article') return 'Article saved as draft successfully.';
  if (type === 'podcast') return 'Podcast saved as draft successfully.';
  if (type === 'reel') return 'Reel saved as draft successfully.';
  if (
    type === 'media' ||
    type === 'image-gallery' ||
    type === 'video'
  ) {
    return 'Media saved as draft successfully.';
  }
  return 'Blog saved as draft successfully.';
}

function defaultSubmittedMessage(type: MyStoriesTypeParam): string {
  if (type === 'article') return 'Article submitted for review successfully.';
  if (type === 'podcast') return 'Podcast submitted for review successfully.';
  if (type === 'reel') return 'Reel submitted for review successfully.';
  if (
    type === 'media' ||
    type === 'image-gallery' ||
    type === 'video'
  ) {
    return 'Media submitted for review successfully.';
  }
  return 'Blog submitted for review successfully.';
}

/** Never surface raw WP/API text on My Stories — map to app-authored copy. */
export function normalizeMyStoriesActionMessage(
  raw: string,
  type: MyStoriesTypeParam,
): string {
  const text = decodeURIComponent(raw).trim();
  if (!text) return defaultSavedMessage(type);
  if (APP_AUTHORED_MY_STORIES_MESSAGES.has(text)) return text;
  if (/^draft copy created for /i.test(text)) return text;

  const lower = text.toLowerCase();
  if (lower.includes('draft')) return defaultDraftMessage(type);
  if (
    lower.includes('queued') ||
    lower.includes('submitted') ||
    lower.includes('review') ||
    lower.includes('approval')
  ) {
    return defaultSubmittedMessage(type);
  }

  return defaultSavedMessage(type);
}

export const PAGE_SIZE_OPTIONS = [10, 20, 50] as const;
export const DEFAULT_CONTENT_TYPE = 'Blog';

export type FiltersState = {
  contentType: string[];
  category: string[];
  status: string[];
  dateFrom: string;
  dateTo: string;
};

export type FilterKey = 'contentType' | 'category' | 'status';
export type OpenFilter = FilterKey | 'dateRange' | null;

export function createEmptyFilters(
  contentType = DEFAULT_CONTENT_TYPE,
): FiltersState {
  return {
    contentType: [contentType],
    category: [],
    status: [],
    dateFrom: '',
    dateTo: '',
  };
}

export function getVisiblePages(
  current: number,
  total: number,
): (number | 'ellipsis')[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, index) => index + 1);
  }
  if (current <= 4) {
    return [1, 2, 3, 4, 5, 6, 'ellipsis', total];
  }
  if (current >= total - 3) {
    return [
      1,
      'ellipsis',
      total - 5,
      total - 4,
      total - 3,
      total - 2,
      total - 1,
      total,
    ];
  }
  return [1, 'ellipsis', current - 1, current, current + 1, 'ellipsis', total];
}

export function matchesFilters(
  row: AdminStoryRow,
  filters: FiltersState,
): boolean {
  if (
    filters.contentType.length > 0 &&
    !filters.contentType.some((contentType) => {
      if (contentType === 'Image Gallery') {
        return (
          row.type === 'Media' &&
          (row.mediaType === undefined || row.mediaType === 'image_gallery')
        );
      }
      if (contentType === 'Video') {
        return row.type === 'Media' && row.mediaType === 'video_gallery';
      }
      return contentType === row.type;
    })
  ) {
    return false;
  }
  if (filters.category.length > 0 && !filters.category.includes(row.category)) {
    return false;
  }
  if (filters.status.length > 0 && !filters.status.includes(row.status)) {
    return false;
  }

  if (filters.dateFrom || filters.dateTo) {
    const rowMs = row.createdAtMs ?? 0;
    if (!rowMs) return false;

    if (filters.dateFrom) {
      const from = new Date(`${filters.dateFrom}T00:00:00`).getTime();
      if (rowMs < from) return false;
    }
    if (filters.dateTo) {
      const to = new Date(`${filters.dateTo}T23:59:59`).getTime();
      if (rowMs > to) return false;
    }
  }

  return true;
}

export function shouldIncludeArticles(filters: FiltersState): boolean {
  return filters.contentType.includes('Article');
}

export function shouldIncludeWrittenStories(filters: FiltersState): boolean {
  return filters.contentType.includes('Blog');
}

export function shouldIncludePodcasts(filters: FiltersState): boolean {
  return filters.contentType.includes('Podcast');
}

export function shouldIncludeReels(filters: FiltersState): boolean {
  return filters.contentType.includes('Reel');
}

export function shouldIncludeMedia(filters: FiltersState): boolean {
  return filters.contentType.some((contentType) =>
    ['Media', 'Image Gallery', 'Video'].includes(contentType),
  );
}

export function canEditStoryRow(row: AdminStoryRow): boolean {
  if (row.status !== 'Draft') {
    return false;
  }
  return (
    row.type === 'Article' ||
    row.type === 'Blog' ||
    row.type === 'Reel' ||
    row.type === 'Media'
  );
}

function articleEditHref(row: AdminStoryRow): string {
  const id =
    row.articleId != null ? String(row.articleId) : (row.id?.trim() ?? '');
  return buildArticleEditHref(id, 'article');
}

function writtenStoryEditHref(row: AdminStoryRow): string {
  const blogId = resolveAdminWrittenStoryBlogId(row.id?.trim() ?? '');
  return buildWrittenStoryEditHref(blogId, 'written');
}

function podcastEditHref(row: AdminStoryRow): string {
  const id = row.podcastId?.trim() || row.id?.trim() || '';
  return buildPodcastEditHref(id, 'podcast');
}

function reelEditHref(row: AdminStoryRow): string {
  const id = row.id?.trim() || '';
  return buildReelEditHref(id, 'reel');
}

function mediaEditHref(row: AdminStoryRow): string {
  const id = row.id?.trim() || '';
  return buildMediaEditHref(id, 'media');
}

export function storyEditHref(row: AdminStoryRow): string | null {
  if (row.type === 'Article') return articleEditHref(row);
  if (row.type === 'Blog') return writtenStoryEditHref(row);
  if (row.type === 'Podcast') return podcastEditHref(row);
  if (row.type === 'Reel') return reelEditHref(row);
  if (row.type === 'Media') return mediaEditHref(row);
  return null;
}
