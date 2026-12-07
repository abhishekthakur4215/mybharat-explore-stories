import type { WrittenModerationFilters } from '@/lib/api/blog-moderation';
import type { ModerationFiltersState } from '@/types/moderation';

/** Filter fields for the podcast moderation list POST body. */
export type PodcastModerationListFilters = {
  author_name?: string;
  author_user_mbp_id?: string;
  from_date?: string;
  to_date?: string;
  category_name?: string;
  title?: string;
};

function trimmedOrUndefined(value: string): string | undefined {
  const trimmed = value.trim();
  return trimmed || undefined;
}

/** Map moderation filter popup → podcast list POST body. */
export function toPodcastModerationListFilters(
  filters: ModerationFiltersState,
): PodcastModerationListFilters {
  return {
    author_name: trimmedOrUndefined(filters.userName),
    author_user_mbp_id: trimmedOrUndefined(filters.mbpId),
    from_date: trimmedOrUndefined(filters.dateFrom),
    to_date: trimmedOrUndefined(filters.dateTo),
    category_name: trimmedOrUndefined(filters.category),
    title: trimmedOrUndefined(filters.title),
  };
}

/** Map UI filter state → `fetch-blog-list` body (mybharat_blog_frontend beta). */
export function toWrittenModerationFilters(
  filters: ModerationFiltersState,
  mode: 'pending' | 'approved',
): WrittenModerationFilters {
  return {
    mbpId: filters.mbpId,
    userName: filters.userName,
    country: filters.country,
    postCode: filters.postCode,
    title: filters.title,
    category: filters.category,
    dateFrom: filters.dateFrom,
    dateTo: filters.dateTo,
    states: filters.states,
    districts: filters.districts,
    ...(mode === 'approved' && filters.publishStatus
      ? { status: filters.publishStatus }
      : {}),
  };
}
