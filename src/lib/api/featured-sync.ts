/**
 * Sync Publishing Settings featured toggles with the placement API.
 */
import {
  FEATURED_DEFAULT_CATEGORY,
  featuredDateRangeFromVisibleDays,
  toFeaturedDateString,
} from '@/lib/api/featured-config';
import {
  createFeatured,
  getFeaturedErrorMessage,
  isFeaturedApiError,
  listAllFeatured,
  removeFeaturedPlacement,
  reorderFeatured,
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

function isFeaturedPlacementExpired(
  item: FeaturedContent,
  today = toFeaturedDateString(),
): boolean {
  return Boolean(item.to_date && item.to_date < today);
}

function isActivelyFeatured(item: FeaturedContent): boolean {
  return item.featured === true && !isFeaturedPlacementExpired(item);
}

function isDuplicatePositionError(error: unknown): boolean {
  if (!isFeaturedApiError(error)) return false;
  if (error.error_code === 'DUPLICATE_POSITION') return true;
  return /position is already taken/i.test(error.message);
}

function isFeaturedPermissionError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const message = error.message.toLowerCase();
  const code =
    isFeaturedApiError(error) && error.error_code
      ? String(error.error_code).toUpperCase()
      : '';
  return (
    code.includes('FORBIDDEN') ||
    code.includes('NOT_ALLOWED') ||
    code.includes('UNAUTHORIZED') ||
    message.includes('not allowed') ||
    message.includes('forbidden') ||
    message.includes('permission')
  );
}

/** Parking slot outside homepage positions 1–3 to avoid unique(position) clashes. */
function parkingPositionFor(contentId: number): number {
  return 9000 + (Math.abs(contentId) % 1000);
}

/**
 * Place a placement at the desired homepage slot by reordering the whole
 * category. Inactive/expired rows are pushed after active ones so they stop
 * blocking positions 1–3 even when individual update/delete is forbidden.
 */
async function placeFeaturedAtPosition(options: {
  placement: FeaturedContent;
  position: number;
  featuredBy: string;
}): Promise<FeaturedContent> {
  let all: FeaturedContent[] = [];
  try {
    all = await listAllFeatured({
      category: FEATURED_DEFAULT_CATEGORY,
      include_expired: true,
    });
  } catch {
    return { ...options.placement, position: options.position, featured: true };
  }

  const target =
    all.find((item) => item.id === options.placement.id) ?? options.placement;
  if (!all.some((item) => item.id === target.id)) {
    all = [...all, target];
  }

  const active = all
    .filter(
      (item) => item.id === target.id || isActivelyFeatured(item),
    )
    .sort((a, b) => a.position - b.position);

  const withoutTarget = active.filter((item) => item.id !== target.id);
  const insertAt = Math.max(
    0,
    Math.min(options.position - 1, withoutTarget.length),
  );
  const orderedActive = [...withoutTarget];
  orderedActive.splice(insertAt, 0, target);

  const orderedIds = orderedActive.map((item) => item.id);
  const orderedSet = new Set(orderedIds);
  const remainder = all
    .map((item) => item.id)
    .filter((id) => !orderedSet.has(id));

  try {
    const reordered = await reorderFeatured({
      category: FEATURED_DEFAULT_CATEGORY,
      ordered_ids: [...orderedIds, ...remainder],
      featured_by: options.featuredBy,
    });

    const fromReorder = reordered.find((item) => item.id === target.id);
    return {
      ...target,
      position: fromReorder?.position ?? options.position,
      featured: true,
    };
  } catch {
    return { ...target, position: options.position, featured: true };
  }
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

    if (!actorUserId) {
      throw new Error(
        'Sign in is required to feature content. Please refresh after signing in.',
      );
    }

    // Avoid unique(position) on write: park outside 1–3, then reorder into place.
    const writePosition =
      position !== undefined ? parkingPositionFor(contentId) : undefined;

    let placement: FeaturedContent | null = null;

    if (existing) {
      try {
        placement = await updateFeatured(existing.id, {
          featured: true,
          from_date,
          to_date,
          ...(writePosition !== undefined ? { position: writePosition } : {}),
          category: FEATURED_DEFAULT_CATEGORY,
          featured_by: actorUserId,
        });
      } catch (updateError) {
        if (isDuplicatePositionError(updateError) && writePosition !== undefined) {
          placement = await updateFeatured(existing.id, {
            featured: true,
            from_date,
            to_date,
            category: FEATURED_DEFAULT_CATEGORY,
            featured_by: actorUserId,
          });
        } else if (
          isFeaturedPermissionError(updateError) &&
          !isActivelyFeatured(existing)
        ) {
          try {
            await removeFeaturedPlacement(
              {
                id: existing.id,
                content_type: existing.content_type,
                content_id: existing.content_id,
                category: existing.category || FEATURED_DEFAULT_CATEGORY,
              },
              { featuredBy: actorUserId },
            );
          } catch {
            // fall through to create
          }
        } else {
          throw updateError;
        }
      }
    }

    if (!placement) {
      try {
        placement = await createFeatured({
          content_type: contentType,
          content_id: contentId,
          category: FEATURED_DEFAULT_CATEGORY,
          featured: true,
          from_date,
          to_date,
          ...(writePosition !== undefined ? { position: writePosition } : {}),
          posted_by: actorUserId,
          featured_by: actorUserId,
          approved_at: nowApprovedAt(),
        });
      } catch (createError) {
        if (
          isDuplicatePositionError(createError) &&
          writePosition !== undefined
        ) {
          placement = await createFeatured({
            content_type: contentType,
            content_id: contentId,
            category: FEATURED_DEFAULT_CATEGORY,
            featured: true,
            from_date,
            to_date,
            posted_by: actorUserId,
            featured_by: actorUserId,
            approved_at: nowApprovedAt(),
          });
        } else {
          throw createError;
        }
      }
    }

    if (position !== undefined && placement) {
      placement = await placeFeaturedAtPosition({
        placement,
        position,
        featuredBy: actorUserId,
      });
    }

    return {
      placement,
      message: existing
        ? `Featured placement updated for “${row.title}”.`
        : `“${row.title}” is now featured.`,
    };
  } catch (error) {
    if (isFeaturedApiError(error)) {
      throw Object.assign(
        new Error(getFeaturedErrorMessage(error.error_code, error.message)),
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
