import type { FiltersState } from '@/components/admin/management/management-helpers';
import type { FetchBlogListPayload } from '@/lib/api/blog-moderation';
import { BLOG_MODERATION_STATUS } from '@/lib/api/blog-moderation';
import {
  PODCAST_MODERATION_STATUS,
  type PodcastModerationStatusCode,
} from '@/lib/api/podcast-config';
import type { ListMyArticlesParams } from '@/types/articles';

import { adminStatusToBlogStatuses } from '@/lib/mappers/blog-to-admin-row';

const ADMIN_STATUS_TO_ARTICLE_CODE: Record<string, number> = {
  Draft: 4,
  Unpublished: 0,
  Pending: 3,
  Submitted: 3,
  Rejected: 2,
  Published: 1,
};

/** ISO date strings (YYYY-MM-DD) for list APIs. */
export function resolveMyStoriesDateRange(
  dateFrom: string,
  dateTo: string,
): { from_date?: string; to_date?: string } {
  const from = dateFrom.trim();
  const to = dateTo.trim();
  return {
    ...(from ? { from_date: from } : {}),
    ...(to ? { to_date: to } : {}),
  };
}

export function resolveMyStoriesCategoryName(
  categories: string[],
): string | undefined {
  return categories.length === 1 ? categories[0] : undefined;
}

export function resolveMyStoriesCategoryNames(
  categories: string[],
): string[] | undefined {
  return categories.length > 1 ? [...categories] : undefined;
}

/**
 * Map UI status labels → articles `article_status` filter.
 * Omit when empty (all statuses). Single code or array when multiple selected.
 */
export function adminStatusesToArticleStatusParam(
  statuses: string[],
): number | number[] | undefined {
  if (statuses.length === 0) return undefined;

  const codes = new Set<number>();
  for (const label of statuses) {
    const code = ADMIN_STATUS_TO_ARTICLE_CODE[label];
    if (code !== undefined) codes.add(code);
  }
  if (codes.size === 0) return undefined;
  if (codes.size === 1) return [...codes][0];
  return [...codes];
}

export function buildMyStoriesArticlesParams(
  filters: FiltersState,
  page: number,
  pageSize: number,
): ListMyArticlesParams {
  const dates = resolveMyStoriesDateRange(filters.dateFrom, filters.dateTo);
  const categoryName = resolveMyStoriesCategoryName(filters.category);
  const categoryNames = resolveMyStoriesCategoryNames(filters.category);

  return {
    page,
    offset: pageSize,
    article_status: adminStatusesToArticleStatusParam(filters.status),
    category_name: categoryName,
    category_names: categoryNames,
    ...dates,
  };
}

export function buildMyStoriesFetchBlogPayload(
  filters: FiltersState,
  page: number,
  pageSize: number,
): FetchBlogListPayload {
  const dates = resolveMyStoriesDateRange(filters.dateFrom, filters.dateTo);
  const categoryName = resolveMyStoriesCategoryName(filters.category);
  const categoryNames = resolveMyStoriesCategoryNames(filters.category);
  const blog_status = adminStatusToBlogStatuses(filters.status);

  return {
    page,
    offset: pageSize,
    ...(blog_status ? { blog_status } : {}),
    ...(categoryName ? { category_name: categoryName } : {}),
    ...(categoryNames ? { category_names: categoryNames } : {}),
    ...dates,
  };
}

export type MyStoriesPodcastListFilters = {
  status?: PodcastModerationStatusCode;
  statuses?: PodcastModerationStatusCode[];
  category_name?: string;
  category_names?: string[];
  from_date?: string;
  to_date?: string;
};

function adminStatusesToPodcastStatusCodes(
  statuses: string[],
): PodcastModerationStatusCode[] | undefined {
  if (statuses.length === 0) return undefined;

  const mapLabel = (label: string): PodcastModerationStatusCode | null => {
    if (label === 'Draft') return PODCAST_MODERATION_STATUS.draft;
    if (label === 'Unpublished') return PODCAST_MODERATION_STATUS.unpublished;
    if (label === 'Pending' || label === 'Submitted') {
      return PODCAST_MODERATION_STATUS.pending;
    }
    if (label === 'Rejected') return PODCAST_MODERATION_STATUS.rejected;
    if (label === 'Published') return PODCAST_MODERATION_STATUS.published;
    return null;
  };

  const codes = new Set<PodcastModerationStatusCode>();
  for (const label of statuses) {
    const code = mapLabel(label);
    if (code !== null) codes.add(code);
  }
  return codes.size > 0 ? [...codes] : undefined;
}

export function buildMyStoriesPodcastListFilters(
  filters: FiltersState,
): MyStoriesPodcastListFilters {
  const dates = resolveMyStoriesDateRange(filters.dateFrom, filters.dateTo);
  const categoryName = resolveMyStoriesCategoryName(filters.category);
  const categoryNames = resolveMyStoriesCategoryNames(filters.category);
  const statusCodes = adminStatusesToPodcastStatusCodes(filters.status);

  const shared = {
    ...(categoryName ? { category_name: categoryName } : {}),
    ...(categoryNames ? { category_names: categoryNames } : {}),
    ...dates,
  };

  if (!statusCodes || statusCodes.length === 0) {
    return shared;
  }

  if (statusCodes.length === 1) {
    return { status: statusCodes[0], ...shared };
  }

  return { statuses: statusCodes, ...shared };
}

export type MyStoriesReelListFilters = {
  status?: string;
  statuses?: string[];
  category_name?: string;
  category_names?: string[];
  from_date?: string;
  to_date?: string;
};

/** Map UI status labels → reels API status strings. */
export function adminStatusesToReelStatuses(
  statuses: string[],
): string[] | undefined {
  if (statuses.length === 0) return undefined;

  const mapLabel = (label: string): string | null => {
    if (label === 'Draft') return 'DRAFT';
    if (label === 'Pending') return 'PENDING';
    if (label === 'Published') return 'PUBLISHED';
    if (label === 'Unpublished') return 'UNPUBLISHED';
    if (label === 'Rejected') return 'REJECTED';
    return null;
  };

  const codes = new Set<string>();
  for (const label of statuses) {
    const code = mapLabel(label);
    if (code) codes.add(code);
  }
  return codes.size > 0 ? [...codes] : undefined;
}

export function buildMyStoriesReelListFilters(
  filters: FiltersState,
): MyStoriesReelListFilters {
  const dates = resolveMyStoriesDateRange(filters.dateFrom, filters.dateTo);
  const categoryName = resolveMyStoriesCategoryName(filters.category);
  const categoryNames = resolveMyStoriesCategoryNames(filters.category);
  const statusCodes = adminStatusesToReelStatuses(filters.status);

  const shared: MyStoriesReelListFilters = {
    ...(categoryName ? { category_name: categoryName } : {}),
    ...(categoryNames ? { category_names: categoryNames } : {}),
    ...dates,
  };

  if (!statusCodes || statusCodes.length === 0) return shared;
  if (statusCodes.length === 1) {
    return { status: statusCodes[0], ...shared };
  }
  return { statuses: statusCodes, ...shared };
}
