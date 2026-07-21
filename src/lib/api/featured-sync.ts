/**
 * Sync Publishing Settings featured toggles with the placement API.
 */
import {
  FEATURED_DEFAULT_CATEGORY,
  featuredDateRangeFromVisibleDays,
} from '@/lib/api/featured-config';
import {
  createFeatured,
  deleteFeatured,
  getFeaturedErrorMessage,
  isFeaturedApiError,
  listFeatured,
  updateFeatured,
} from '@/lib/api/featured';
import {
  moderationContentTypeToFeatured,
  parseFeaturedContentId,
} from '@/lib/api/featured-hydrate';
import type { PublishingSettings } from '@/lib/moderation/publishing-settings';
import type { FeaturedContent } from '@/types/featured';
import type { ModerationSubmissionRow } from '@/types/moderation';

export type SyncFeaturedPlacementResult = {
  placement: FeaturedContent | null;
  message: string;
};

async function findExistingPlacement(
  contentType: 'blog' | 'podcast',
  contentId: number,
): Promise<FeaturedContent | null> {
  const items = await listFeatured({
    content_type: contentType,
    category: FEATURED_DEFAULT_CATEGORY,
    include_expired: true,
    limit: 100,
  });
  return (
    items.find(
      (item) =>
        item.content_type === contentType && item.content_id === contentId,
    ) ?? null
  );
}

/**
 * Create / update / remove a featured placement from Publishing Settings.
 * `publishStory` is handled separately by WP / podcast moderation APIs.
 */
export async function syncFeaturedPlacementFromSettings(
  row: ModerationSubmissionRow,
  settings: PublishingSettings,
): Promise<SyncFeaturedPlacementResult> {
  const contentType = moderationContentTypeToFeatured(row.contentType);
  if (contentType !== 'blog' && contentType !== 'podcast') {
    return {
      placement: null,
      message: 'Only written stories and podcasts can be featured.',
    };
  }

  const contentId = parseFeaturedContentId(row.sourceId);
  if (contentId === null) {
    return {
      placement: null,
      message:
        'This item needs a numeric content id before it can be featured.',
    };
  }

  try {
    const existing = await findExistingPlacement(contentType, contentId);

    if (!settings.featuredStory) {
      if (existing) {
        await deleteFeatured(existing.id);
        return {
          placement: null,
          message: `Removed “${row.title}” from featured placements.`,
        };
      }
      return {
        placement: null,
        message: `Draft publishing settings saved for “${row.title}”.`,
      };
    }

    const { from_date, to_date } = featuredDateRangeFromVisibleDays(
      settings.visibleDays,
    );
    const positionRaw = Number(settings.featuredPosition);
    const position =
      Number.isFinite(positionRaw) && positionRaw >= 1 && positionRaw <= 3
        ? Math.trunc(positionRaw)
        : undefined;

    if (existing) {
      const updated = await updateFeatured(existing.id, {
        featured: true,
        from_date,
        to_date,
        ...(position !== undefined ? { position } : {}),
        category: FEATURED_DEFAULT_CATEGORY,
      });
      return {
        placement: updated,
        message: `Featured placement updated for “${row.title}”.`,
      };
    }

    const created = await createFeatured({
      content_type: contentType,
      content_id: contentId,
      category: FEATURED_DEFAULT_CATEGORY,
      featured: true,
      from_date,
      to_date,
      ...(position !== undefined ? { position } : {}),
    });
    return {
      placement: created,
      message: `“${row.title}” is now featured.`,
    };
  } catch (error) {
    if (isFeaturedApiError(error)) {
      throw Object.assign(
        new Error(
          getFeaturedErrorMessage(error.error_code, error.message),
        ),
        {
          status: error.status,
          error_code: error.error_code,
          errors: error.errors,
        },
      );
    }
    throw error;
  }
}

/** Look up an existing placement for a moderation row (for UI prefill). */
export async function findFeaturedPlacementForRow(
  row: ModerationSubmissionRow,
): Promise<FeaturedContent | null> {
  const contentType = moderationContentTypeToFeatured(row.contentType);
  if (contentType !== 'blog' && contentType !== 'podcast') return null;
  const contentId = parseFeaturedContentId(row.sourceId);
  if (contentId === null) return null;
  try {
    return await findExistingPlacement(contentType, contentId);
  } catch {
    return null;
  }
}
