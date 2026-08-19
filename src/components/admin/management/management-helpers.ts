import type { AdminStoryRow } from '@/data/admin-stories';
import {
  adminContentTypeToQueryParam,
  appendMyStoriesTypeToHref,
} from '@/lib/admin/my-stories-type';
import {
  buildArticleEditHref,
  buildWrittenStoryEditHref,
  resolveAdminWrittenStoryBlogId,
} from '@/lib/admin/edit-hrefs';

export const PAGE_SIZE_OPTIONS = [10, 20, 50] as const;
export const DEFAULT_CONTENT_TYPE = 'Written Story';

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
    !filters.contentType.includes(row.type)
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
  return filters.contentType.includes('Written Story');
}

export function shouldIncludePodcasts(filters: FiltersState): boolean {
  return filters.contentType.includes('Podcast');
}

export function canEditStoryRow(row: AdminStoryRow): boolean {
  if (row.status !== 'Pending' && row.status !== 'Draft') return false;
  return row.type === 'Article' || row.type === 'Written Story';
}

function articleEditHref(row: AdminStoryRow): string {
  const id =
    row.articleId != null ? String(row.articleId) : (row.id?.trim() ?? '');
  return buildArticleEditHref(id);
}

function writtenStoryEditHref(row: AdminStoryRow): string {
  const blogId = resolveAdminWrittenStoryBlogId(row.id?.trim() ?? '');
  return buildWrittenStoryEditHref(blogId);
}

export function storyEditHref(row: AdminStoryRow): string | null {
  const typeParam = adminContentTypeToQueryParam(row.type);
  let href: string | null = null;
  if (row.type === 'Article') href = articleEditHref(row);
  if (row.type === 'Written Story') href = writtenStoryEditHref(row);
  if (!href || !typeParam) return href;
  return appendMyStoriesTypeToHref(href, typeParam);
}
