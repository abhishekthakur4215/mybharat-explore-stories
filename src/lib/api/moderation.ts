/**
 * Moderation panel data loaders.
 *
 * Written Stories (pending / approved) load from WordPress Voices APIs via
 * `blog-moderation.ts` — client-side (needs `token` cookie or env token).
 * This module only provides review/detail helpers + empty SSR shells.
 */

import { getStoryDetailContent } from '@/lib/api/blogs';
import { listAllFeatured } from '@/lib/api/featured';
import { hydrateModerationFeaturedItems } from '@/lib/api/featured-hydrate';
import {
  getPodcastApiItems,
  getPodcastDetailContent,
} from '@/lib/api/podcasts';
import { MODERATION_STAT_CARDS } from '@/data/moderation';
import { mapPodcastsToModerationRows } from '@/lib/mappers/podcast-to-moderation';
import type { DetailPageContent } from '@/types/detail';
import type {
  ModerationFeaturedItem,
  ModerationStatCard,
  ModerationSubmissionRow,
} from '@/types/moderation';

/** SSR shell: client `ModerationQueueView` fetches WP pending list. */
export async function getModerationPendingRows(): Promise<
  ModerationSubmissionRow[]
> {
  return [];
}

/** SSR shell: client `ModerationQueueView` fetches WP approved list. */
export async function getModerationApprovedRows(): Promise<
  ModerationSubmissionRow[]
> {
  return [];
}

/**
 * Uses the same API source as the landing-page podcast carousel.
 * Public feed items are published/approved; pending items appear only when
 * an authenticated/CDN payload explicitly exposes a pending status.
 */
export async function getModerationPodcastRows(
  queue: 'pending' | 'approved',
): Promise<ModerationSubmissionRow[]> {
  try {
    const items = await getPodcastApiItems();
    return mapPodcastsToModerationRows(items).filter(
      (row) => row.queue === queue,
    );
  } catch (error) {
    console.error(
      `[moderation] Failed to load ${queue} podcasts:`,
      error instanceof Error ? error.message : error,
    );
    return [];
  }
}

export async function getModerationSubmissionMeta(
  _contentType: string,
  _id: string,
): Promise<ModerationSubmissionRow | null> {
  return null;
}

export async function getModerationStats(): Promise<ModerationStatCard[]> {
  return MODERATION_STAT_CARDS.map((card) => ({ ...card }));
}

export async function getModerationFeaturedItems(
  options?: { token?: string },
): Promise<ModerationFeaturedItem[]> {
  try {
    const placements = await listAllFeatured(
      {
        featured: true,
        include_expired: false,
      },
      undefined,
      undefined,
      { token: options?.token, revalidate: false },
    );
    return hydrateModerationFeaturedItems(placements, {
      token: options?.token,
    });
  } catch (error) {
    console.error(
      '[moderation] Failed to load featured placements:',
      error instanceof Error ? error.message : error,
    );
    return [];
  }
}

export async function getModerationReviewContent(
  contentType: string,
  id: string,
): Promise<DetailPageContent | null> {
  if (contentType === 'written') {
    return getStoryDetailContent(id);
  }
  if (contentType === 'podcast') {
    return getPodcastDetailContent(id);
  }
  return null;
}
