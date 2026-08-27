import { buildModerationReviewHref } from '@/lib/api/moderation';
import { resolveArticleDateRaw } from '@/lib/datetime/ist';
import { formatEngagementCount } from '@/lib/mappers/article-to-admin-row';
import { formatBlogDate } from '@/lib/mappers/blog-to-story';
import { resolveArticleLocation } from '@/lib/mappers/resolve-article-location';
import { firstNonEmpty } from '@/lib/strings';
import type { MasterDistrict, MasterState } from '@/lib/api/states-districts';
import type { ArticleApiItem } from '@/types/articles';
import type {
  ModerationQueue,
  ModerationSubmissionRow,
  ModerationUserType,
} from '@/types/moderation';

/** Align with create/list: 4/0 draft, 3 pending, 1 published. */
export const ARTICLE_MODERATION_STATUS = {
  draft: 4,
  pending: 3,
  published: 1,
  rejected: 2,
} as const;

function guessUserType(authorName: string, authorType?: string): ModerationUserType {
  const fromType = authorType?.trim().toLowerCase() ?? '';
  if (fromType.includes('admin')) return 'Admin';
  if (fromType === 'partner' || fromType === '51' || fromType.includes('partner')) {
    return 'Volunteer';
  }
  if (fromType === 'nodal' || fromType === '18' || fromType.includes('nodal')) {
    return 'Admin';
  }
  if (
    fromType === 'youth' ||
    fromType === '6' ||
    fromType.includes('youth') ||
    fromType.includes('volunteer')
  ) {
    return 'Youth';
  }

  const lower = authorName.toLowerCase();
  if (lower.includes('admin')) return 'Admin';
  if (lower.includes('volunteer')) return 'Volunteer';
  return 'Youth';
}

function resolveArticleStatus(item: ArticleApiItem): number | string {
  if (typeof item.article_status === 'number') return item.article_status;
  if (typeof item.status === 'number' || typeof item.status === 'string') {
    return item.status;
  }
  return '';
}

/** Numeric id for featured API `content_id` (falls back to numeric `id`). */
export function resolveArticleFeaturedId(item: ArticleApiItem): number | null {
  if (
    typeof item.article_id === 'number' &&
    Number.isFinite(item.article_id) &&
    item.article_id > 0
  ) {
    return Math.trunc(item.article_id);
  }
  if (typeof item.id === 'number' && Number.isFinite(item.id) && item.id > 0) {
    return Math.trunc(item.id);
  }
  const parsed = Number(item.id);
  if (Number.isFinite(parsed) && parsed > 0) return Math.trunc(parsed);
  return null;
}

/**
 * Prefer UUID/`id` when present; otherwise numeric `article_id`.
 * Real list responses often omit `id` and only return `article_id`.
 */
export function resolveArticleDetailId(item: ArticleApiItem): string | null {
  if (typeof item.id === 'string') {
    const trimmed = item.id.trim();
    if (trimmed && trimmed !== 'undefined' && trimmed !== 'null') {
      return trimmed;
    }
  }
  if (typeof item.id === 'number' && Number.isFinite(item.id) && item.id > 0) {
    return String(Math.trunc(item.id));
  }

  const featuredId = resolveArticleFeaturedId(item);
  return featuredId != null ? String(featuredId) : null;
}

function queueFromArticleStatus(
  status: number | string,
): Extract<ModerationQueue, 'pending' | 'approved'> {
  if (typeof status === 'number') {
    if (status === ARTICLE_MODERATION_STATUS.published) return 'approved';
    return 'pending';
  }

  const normalized = String(status).trim().toLowerCase();
  if (
    normalized === 'published' ||
    normalized === 'approved' ||
    normalized === '1'
  ) {
    return 'approved';
  }
  return 'pending';
}

/** Human-readable article status for review / moderation chrome. */
export function articleStatusDisplayLabel(
  status: number | string,
): string {
  if (typeof status === 'number') {
    if (status === 4 || status === 0) return 'Draft';
    if (status === ARTICLE_MODERATION_STATUS.pending) return 'Pending';
    if (status === 2) return 'Rejected';
    if (status === ARTICLE_MODERATION_STATUS.published) return 'Approved';
    return 'Draft';
  }

  const normalized = String(status ?? '')
    .trim()
    .toLowerCase();
  if (normalized === 'draft' || normalized === 'unpublished') return 'Draft';
  if (normalized === 'submitted' || normalized === 'pending') return 'Pending';
  if (normalized === 'rejected' || normalized === 'disapproved') {
    return 'Rejected';
  }
  if (normalized === 'published' || normalized === 'approved' || normalized === '1') {
    return 'Approved';
  }
  return 'Draft';
}

export function mapArticleToModerationRow(
  item: ArticleApiItem,
  queueOverride?: ModerationQueue,
  locationContext?: {
    states?: MasterState[];
    districts?: MasterDistrict[];
  },
): ModerationSubmissionRow | null {
  const title = firstNonEmpty(item.title, item.article_title);
  if (!title) return null;

  const reviewId = resolveArticleDetailId(item);
  if (!reviewId) return null;

  const featuredId = resolveArticleFeaturedId(item);
  const rowKey = featuredId != null ? String(featuredId) : reviewId;
  const submittedBy = firstNonEmpty(item.authorName, item.author_name, 'MY Bharat');
  const dateRaw = resolveArticleDateRaw(item) ?? '';
  const status = resolveArticleStatus(item);
  const queue = queueOverride ?? queueFromArticleStatus(status);
  const statusDisplay = articleStatusDisplayLabel(status);
  const isPublished =
    statusDisplay === 'Approved' ||
    status === ARTICLE_MODERATION_STATUS.published ||
    String(status).toLowerCase() === 'published';

  const { state, district } = resolveArticleLocation(
    item,
    locationContext?.states,
    locationContext?.districts,
  );

  return {
    id: `article-${rowKey}`,
    sourceId: rowKey,
    title,
    contentType: 'article',
    typeLabel: 'Article',
    submittedBy,
    userType: guessUserType(submittedBy, item.author_type),
    state,
    district,
    dateLabel: dateRaw ? formatBlogDate(dateRaw) : '—',
    dateIso: dateRaw || undefined,
    queue,
    published: isPublished,
    statusDisplay,
    reviewHref: buildModerationReviewHref('article', reviewId),
    views: formatEngagementCount(item.engagement?.view_count),
    likes: formatEngagementCount(item.engagement?.like_count),
  };
}

export function mapArticlesToModerationRows(
  items: ArticleApiItem[],
  queueOverride?: ModerationQueue,
  locationContext?: {
    states?: MasterState[];
    districts?: MasterDistrict[];
  },
): ModerationSubmissionRow[] {
  return items
    .map((item) =>
      mapArticleToModerationRow(item, queueOverride, locationContext),
    )
    .filter((row): row is ModerationSubmissionRow => row !== null)
    .sort((a, b) => {
      const aTime = a.dateIso ? new Date(a.dateIso).getTime() : 0;
      const bTime = b.dateIso ? new Date(b.dateIso).getTime() : 0;
      return bTime - aTime;
    });
}
