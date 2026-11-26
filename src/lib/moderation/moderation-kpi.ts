import { fetchArticleModerationKpi } from '@/lib/api/articles';
import { fetchBlogModerationKpi } from '@/lib/api/blog-moderation';
import { isBlogWpApiConfigured } from '@/lib/api/blog-moderation';
import { isArticlesApiConfigured } from '@/lib/api/articles';
import { fetchPodcastModerationKpi } from '@/lib/api/podcast-moderation';
import { isPodcastApiConfigured } from '@/lib/api/podcast-config';
import { fetchReelModerationKpi } from '@/lib/api/reel-moderation';
import { isReelsApiConfigured } from '@/lib/api/reels';
import {
  EMPTY_MODERATION_KPI,
  EMPTY_MODERATION_KPI_WEEK,
} from '@/lib/moderation/kpi-normalize';
import type { ModerationKpiCounts } from '@/types/moderation';

export { EMPTY_MODERATION_KPI } from '@/lib/moderation/kpi-normalize';

export function formatModerationWeekDelta(count: number): string {
  return `+${Math.max(0, count)}`;
}

export function sumModerationKpi(
  a: ModerationKpiCounts,
  b: ModerationKpiCounts,
): ModerationKpiCounts {
  return {
    pending: a.pending + b.pending,
    approved: a.approved + b.approved,
    rejected: a.rejected + b.rejected,
    this_week: {
      pending: a.this_week.pending + b.this_week.pending,
      approved: a.this_week.approved + b.this_week.approved,
      rejected: a.this_week.rejected + b.this_week.rejected,
    },
  };
}

/**
 * Load combined moderation KPI for Pending submissions stat cards.
 * Fetches blog + article + podcast + reel KPI in parallel; partial success when one backend fails.
 */
export async function fetchCombinedModerationKpi(options?: {
  token?: string;
}): Promise<ModerationKpiCounts> {
  const tasks: Promise<ModerationKpiCounts>[] = [];

  if (isBlogWpApiConfigured()) {
    tasks.push(fetchBlogModerationKpi({ token: options?.token }));
  }
  if (isArticlesApiConfigured()) {
    tasks.push(fetchArticleModerationKpi({ token: options?.token }));
  }
  if (isPodcastApiConfigured()) {
    tasks.push(fetchPodcastModerationKpi({ token: options?.token }));
  }
  if (isReelsApiConfigured()) {
    tasks.push(fetchReelModerationKpi());
  }

  if (tasks.length === 0) {
    return {
      ...EMPTY_MODERATION_KPI,
      this_week: { ...EMPTY_MODERATION_KPI_WEEK },
    };
  }

  const results = await Promise.allSettled(tasks);
  let combined: ModerationKpiCounts = {
    ...EMPTY_MODERATION_KPI,
    this_week: { ...EMPTY_MODERATION_KPI_WEEK },
  };
  let successCount = 0;

  for (const result of results) {
    if (result.status === 'fulfilled') {
      combined = sumModerationKpi(combined, result.value);
      successCount += 1;
    }
  }

  if (successCount === 0) {
    throw new Error('Failed to load moderation KPI from all sources.');
  }

  return combined;
}
