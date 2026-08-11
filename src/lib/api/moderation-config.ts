/**
 * Single source of truth for moderation routes and UI limits.
 * Wire future moderation/listing filter APIs here — not in components.
 */

import {
  encodeArticleIdParam,
  encodeBlogIdParam,
} from '@/lib/id-crypto';

export const MODERATION_PATHS = {
  pending: '/pending-submissions',
  approved: '/approved-submissions',
  featured: '/featured-content',
  management: '/my-stories',
  /** Placeholders: {contentType}, {id} */
  reviewPattern: '/review-submission/{contentType}/{id}',
} as const;

export const MODERATION_FEATURED_LIMIT = Number(
  process.env.MODERATION_FEATURED_LIMIT ?? 8,
);

export const MODERATION_REVALIDATE_SECONDS = Number(
  process.env.MODERATION_REVALIDATE_SECONDS ?? 300,
);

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
