/**
 * Moderation panel data loaders.
 *
 * Written Stories (pending / approved) load from WordPress Voices APIs via
 * `blog-moderation.ts` — client-side (needs `token` cookie or env token).
 * This module only provides review/detail helpers + empty SSR shells.
 */

import {
  encodeArticleIdParam,
  encodeBlogIdParam,
} from '@/lib/id-crypto';
import { getStoryDetailContent } from '@/lib/api/blogs';
import type { DetailPageContent } from '@/types/detail';
import type {
  ModerationFeaturedItem,
  ModerationStatCard,
  ModerationSubmissionRow,
} from '@/types/moderation';

// --- Config ---

/**
 * Single source of truth for moderation routes and UI limits.
 * Wire future moderation/listing filter APIs here — not in components.
 */

export const MODERATION_PATHS = {
  pending: '/pending-submissions',
  approved: '/approved-submissions',
  featured: '/featured-content',
  management: '/my-stories',
  /** Placeholders: {contentType}, {id} */
  reviewPattern: '/review-submission/{contentType}/{id}',
} as const;

export const MODERATION_FEATURED_LIMIT = 8;

export const MODERATION_REVALIDATE_SECONDS = 300;

function moderationReviewIdSegment(contentType: string, id: string): string {
  const trimmed = id.trim();
  if (!trimmed) return trimmed;

  const numericId = Number(trimmed);
  if (Number.isFinite(numericId) && numericId > 0) {
    if (contentType === 'written') {
      return encodeBlogIdParam(Math.trunc(numericId));
    }
    if (contentType === 'article') {
      return encodeArticleIdParam(Math.trunc(numericId));
    }
  }

  return trimmed;
}

export function buildModerationReviewHref(
  contentType: string,
  id: string,
): string {
  const reviewId = moderationReviewIdSegment(contentType, id);
  return MODERATION_PATHS.reviewPattern
    .replace('{contentType}', encodeURIComponent(contentType))
    .replace('{id}', encodeURIComponent(reviewId));
}

// --- Server API ---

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

export async function getModerationSubmissionMeta(
  _contentType: string,
  _id: string,
): Promise<ModerationSubmissionRow | null> {
  return null;
}

export async function getModerationStats(): Promise<ModerationStatCard[]> {
  const { MODERATION_STAT_CARDS } = await import('@/data/moderation');
  return MODERATION_STAT_CARDS.map((card) => ({ ...card }));
}

export async function getModerationFeaturedItems(
  options?: { token?: string },
): Promise<ModerationFeaturedItem[]> {
  try {
    const {
      listAllFeatured,
      hydrateModerationFeaturedItems,
      toFeaturedDateString,
      FEATURED_ACTIVE_LIMIT_PER_TYPE,
    } = await import('@/lib/api/featured');
    const today = toFeaturedDateString();
    const placements = await listAllFeatured(
      {
        featured: true,
        include_expired: false,
        to_date: today,
      },
      undefined,
      undefined,
      { token: options?.token, revalidate: false },
    );
    const homepageSlots = placements.filter(
      (item) =>
        item.position >= 1 && item.position <= FEATURED_ACTIVE_LIMIT_PER_TYPE,
    );
    return hydrateModerationFeaturedItems(homepageSlots, {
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
  return null;
}
