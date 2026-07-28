/**
 * Sync Publishing Settings featured toggles with the placement API.
 */
import {
  FEATURED_DEFAULT_CATEGORY,
  featuredDateRangeFromVisibleDays,
} from '@/lib/api/featured-config';
import {
  createFeatured,
  getFeaturedErrorMessage,
  isFeaturedApiError,
  listAllFeatured,
  removeFeaturedPlacement,
  updateFeatured,
} from '@/lib/api/featured';
import {
  moderationContentTypeToFeatured,
  parseFeaturedContentId,
} from '@/lib/api/featured-hydrate';
import type { PublishingSettings } from '@/lib/moderation/publishing-settings';
import type { FeaturedContent, FeaturedContentType } from '@/types/featured';
import type { ModerationSubmissionRow } from '@/types/moderation';

export type SyncFeaturedPlacementResult = {
  placement: FeaturedContent | null;
  message: string;
};

export type SyncFeaturedPlacementOptions = {
  /** Portal user id string for `posted_by` / `featured_by`. */
  actorUserId?: string;
};

async function findExistingPlacement(
  contentType: FeaturedContentType,
  contentId: number,
): Promise<FeaturedContent | null> {
  const items = await listAllFeatured({
    content_type: contentType,
    category: FEATURED_DEFAULT_CATEGORY,
    include_expired: true,
  });
  return (
    items.find(
      (item) =>
        item.content_type === contentType && item.content_id === contentId,
    ) ?? null
  );
}

function nowApprovedAt(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/**
 * Create / update / remove a featured placement from Publishing Settings.
 * `publishStory` is handled separately by WP / podcast moderation APIs.
 */
export async function syncFeaturedPlacementFromSettings(
  row: ModerationSubmissionRow,
  settings: PublishingSettings,
  options?: SyncFeaturedPlacementOptions,
): Promise<SyncFeaturedPlacementResult> {
  const contentType = moderationContentTypeToFeatured(row.contentType);
  if (!contentType) {
    if (settings.featuredStory) {
      throw new Error('This content type cannot be featured.');
    }
    return {
      placement: null,
      message: `Draft publishing settings saved for “${row.title}”.`,
    };
  }

  const contentId = parseFeaturedContentId(row.sourceId);
  if (contentId === null) {
    if (settings.featuredStory) {
      throw new Error(
        'This item needs a numeric content id before it can be featured.',
      );
    }
    return {
      placement: null,
      message: `Draft publishing settings saved for “${row.title}”.`,
    };
  }

  const actorUserId = options?.actorUserId?.trim() || undefined;

  try {
    const existing = await findExistingPlacement(contentType, contentId);

    if (!settings.featuredStory) {
      if (existing) {
        await removeFeaturedPlacement(
          {
            id: existing.id,
            content_type: existing.content_type,
            content_id: existing.content_id,
            category: existing.category,
          },
          { featuredBy: actorUserId },
        );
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
      if (!actorUserId) {
        throw new Error(
          'Sign in is required to update featured placements. Please refresh after signing in.',
        );
      }

      const updated = await updateFeatured(existing.id, {
        featured: true,
        from_date,
        to_date,
        ...(position !== undefined ? { position } : {}),
        category: FEATURED_DEFAULT_CATEGORY,
        featured_by: actorUserId,
      });
      return {
        placement: updated,
        message: `Featured placement updated for “${row.title}”.`,
      };
    }

    if (!actorUserId) {
      throw new Error(
        'Sign in is required to feature content. Please refresh after signing in.',
      );
    }

    const created = await createFeatured({
      content_type: contentType,
      content_id: contentId,
      category: FEATURED_DEFAULT_CATEGORY,
      featured: true,
      from_date,
      to_date,
      ...(position !== undefined ? { position } : {}),
      posted_by: actorUserId,
      featured_by: actorUserId,
      approved_at: nowApprovedAt(),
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
  if (!contentType) return null;
  const contentId = parseFeaturedContentId(row.sourceId);
  if (contentId === null) return null;
  try {
    return await findExistingPlacement(contentType, contentId);
  } catch {
    return null;
  }
}
