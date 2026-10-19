import { todayIstIsoDate } from '@/lib/datetime/ist';

export type DateRangePayload = {
  from_date?: string;
  to_date?: string;
};

/**
 * Floor date for a To-only filter — safely older than any real content, so a
 * To-only selection means "everything up to and including the To date".
 */
export const EARLIEST_FILTER_DATE = '2000-01-01';

/**
 * Normalize a From/To date-range filter into API payload fields.
 *
 * - From set, To empty  → `to_date` defaults to today (IST), so range APIs
 *   that require both bounds filter correctly from a single From date.
 * - To set, From empty  → `from_date` defaults to EARLIEST_FILTER_DATE, so a
 *   To-only selection returns all past data up to the To date.
 * - Both set            → used as-is.
 * - Neither set         → `{}` (no date filter).
 *
 * Shared by My Stories and the moderation (blog/article/podcast) list builders
 * so the single-date behavior stays consistent everywhere.
 */
export function resolveDateRangeFilter(
  dateFrom: string | undefined,
  dateTo: string | undefined,
): DateRangePayload {
  const from = (dateFrom ?? '').trim();
  const to = (dateTo ?? '').trim();

  if (from && !to) {
    return { from_date: from, to_date: todayIstIsoDate() };
  }

  if (!from && to) {
    return { from_date: EARLIEST_FILTER_DATE, to_date: to };
  }

  return {
    ...(from ? { from_date: from } : {}),
    ...(to ? { to_date: to } : {}),
  };
}
