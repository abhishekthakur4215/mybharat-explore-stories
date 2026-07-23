import type { WrittenModerationFilters } from '@/lib/api/blog-moderation';
import type { ModerationFiltersState } from '@/types/moderation';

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
    datePosted: filters.dateFrom,
    ...(mode === 'approved' && filters.publishStatus
      ? { status: filters.publishStatus }
      : {}),
  };
}
