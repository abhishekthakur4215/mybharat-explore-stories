/**
 * Reel moderation helpers on top of `/fetch-reels` + `/update-reel`.
 * Backend list currently accepts only page/offset, so status is filtered client-side.
 */
import {
  fetchReels,
  isReelsApiConfigured,
  updateReel,
  type ReelListItem,
  type ReelStatus,
} from '@/lib/api/reels';
import { loadLocationContext } from '@/lib/mappers/location-context';
import {
  mapReelsToModerationRows,
  mapReelToModerationRow,
} from '@/lib/mappers/reel-to-moderation';
import type { ModerationSubmissionRow } from '@/types/moderation';

export type ReelModerationQueue = 'pending' | 'approved';

const LIST_PAGE_SIZE = 50;
const MAX_LIST_PAGES = 20;

function matchesQueueStatus(
  item: ReelListItem,
  queue: ReelModerationQueue,
): boolean {
  const status = String(item.status ?? '')
    .trim()
    .toUpperCase();
  // Approved tab mirrors podcasts: published + unpublished (so it can be re-published).
  if (queue === 'approved') {
    return status === 'PUBLISHED' || status === 'UNPUBLISHED';
  }
  return status === 'PENDING' || status === 'SCHEDULED';
}

async function fetchMatchingReelItems(
  queue: ReelModerationQueue,
): Promise<ReelListItem[]> {
  const matched: ReelListItem[] = [];
  let page = 1;

  while (page <= MAX_LIST_PAGES) {
    const result = await fetchReels({ page, offset: LIST_PAGE_SIZE });
    for (const item of result.items) {
      if (matchesQueueStatus(item, queue)) matched.push(item);
    }
    if (result.items.length < LIST_PAGE_SIZE) break;
    if (page * LIST_PAGE_SIZE >= result.total) break;
    page += 1;
  }

  return matched;
}

export type FetchReelModerationPageOptions = {
  page?: number;
  pageSize?: number;
};

export type FetchReelModerationPageResult = {
  rows: ModerationSubmissionRow[];
  total: number;
};

/**
 * Load pending/approved reel rows for the moderation queue table.
 * Paginates client-side after filtering by status.
 */
export async function fetchReelModerationPage(
  queue: ReelModerationQueue,
  options?: FetchReelModerationPageOptions,
): Promise<FetchReelModerationPageResult> {
  if (!isReelsApiConfigured()) {
    throw new Error(
      'Reels API is not configured (NEXT_PUBLIC_STORIES_API_BASE_URL).',
    );
  }

  const page = Math.max(1, options?.page ?? 1);
  const pageSize = Math.max(1, options?.pageSize ?? 10);
  const items = await fetchMatchingReelItems(queue);
  const locationContext = await loadLocationContext(
    items.map((item) => ({
      stateId: item.state_code,
      districtId: item.district_code,
    })),
    { preferMasterIds: true },
  );
  const rows = mapReelsToModerationRows(items, queue, locationContext);
  const start = (page - 1) * pageSize;

  return {
    rows: rows.slice(start, start + pageSize),
    total: rows.length,
  };
}

export async function changeReelModerationStatus(options: {
  id: string;
  status: Extract<
    ReelStatus,
    'PUBLISHED' | 'UNPUBLISHED' | 'REJECTED' | 'PENDING' | 'DRAFT'
  >;
}): Promise<string> {
  const id = options.id.trim();
  if (!id) {
    throw new Error('Reel id is required to change moderation status.');
  }
  return updateReel({ id, status: options.status });
}

/** Re-export for callers that only need a single-row map. */
export { mapReelToModerationRow };

/** Reel moderation KPI — POST /fetch-reel-kpi. */
export { fetchReelKpi as fetchReelModerationKpi } from '@/lib/api/reels';
