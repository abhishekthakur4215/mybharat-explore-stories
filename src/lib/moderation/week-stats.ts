import {
  fetchWrittenModerationRows,
  type WrittenModerationQueue,
} from '@/lib/api/blog-moderation';
import {
  BLOG_MODERATION_MAX_PAGES,
  BLOG_MODERATION_PAGE_SIZE,
} from '@/lib/api/blog-moderation-config';

/** Calendar days to include in the “This week” KPI badge (Option A: posted_date). */
export const MODERATION_WEEK_DAYS = 7;

/** Local `YYYY-MM-DD` — same shape as blog `posted_date`. */
export function getModerationWeekStartDate(
  days = MODERATION_WEEK_DAYS,
): string {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - days);
  const year = start.getFullYear();
  const month = String(start.getMonth() + 1).padStart(2, '0');
  const day = String(start.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatModerationWeekDelta(count: number): string {
  return `+${Math.max(0, count)}`;
}

/** Compare calendar days (`YYYY-MM-DD`) — avoids timezone drift on date-only strings. */
export function isPostedOnOrAfter(dateIso: string | undefined, startDay: string): boolean {
  if (!dateIso?.trim()) return false;
  const postedDay = dateIso.trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(postedDay)) return false;
  return postedDay >= startDay;
}

/**
 * Count queue rows whose `posted_date` falls in the last N calendar days.
 *
 * Option A: uses submission date, not moderation action date.
 * - Pending: new submissions this week still pending
 * - Approved / Rejected: submitted this week and currently in that status
 *
 * Pages through `fetch-blog-list` because the WP `posted_date` filter is
 * exact-match only (range filter returns 0).
 */
export async function fetchWrittenModerationWeekCount(
  queue: WrittenModerationQueue,
  options?: { token?: string; days?: number },
): Promise<number> {
  const days = options?.days ?? MODERATION_WEEK_DAYS;
  const weekStart = getModerationWeekStartDate(days);
  let count = 0;
  let page = 1;

  while (page <= BLOG_MODERATION_MAX_PAGES) {
    const { rows, total } = await fetchWrittenModerationRows({
      queue,
      page,
      pageSize: BLOG_MODERATION_PAGE_SIZE,
      token: options?.token,
    });

    count += rows.filter((row) => isPostedOnOrAfter(row.dateIso, weekStart))
      .length;

    if (rows.length === 0 || page * BLOG_MODERATION_PAGE_SIZE >= total) {
      break;
    }
    page += 1;
  }

  return count;
}

export type ModerationWeekCounts = {
  pending: number;
  approved: number;
  rejected: number;
};

export async function fetchModerationWeekCounts(options?: {
  token?: string;
  days?: number;
}): Promise<ModerationWeekCounts> {
  const [pending, approved, rejected] = await Promise.all([
    fetchWrittenModerationWeekCount('pending', options),
    fetchWrittenModerationWeekCount('approved', options),
    fetchWrittenModerationWeekCount('rejected', options),
  ]);

  return { pending, approved, rejected };
}
