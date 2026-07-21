/**
 * Single source of truth for moderation routes and UI limits.
 * Wire future moderation/listing filter APIs here — not in components.
 */

export const MODERATION_PATHS = {
  pending: '/pending-submissions',
  approved: '/approved-submissions',
  featured: '/featured-content',
  management: '/success-stories-management',
  /** Placeholders: {contentType}, {id} */
  reviewPattern: '/review-submission/{contentType}/{id}',
} as const;

export const MODERATION_FEATURED_LIMIT = Number(
  process.env.MODERATION_FEATURED_LIMIT ?? 8,
);

export const MODERATION_REVALIDATE_SECONDS = Number(
  process.env.MODERATION_REVALIDATE_SECONDS ?? 300,
);

export function buildModerationReviewHref(
  contentType: string,
  id: string,
): string {
  return MODERATION_PATHS.reviewPattern
    .replace('{contentType}', encodeURIComponent(contentType))
    .replace('{id}', encodeURIComponent(id));
}
