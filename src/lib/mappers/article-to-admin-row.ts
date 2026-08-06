import type { AdminStoryRow, AdminStoryStatus } from '@/data/admin-stories';
import { parseAdminCreatedAtMs } from '@/data/admin-stories';
import { getDetailRoute } from '@/lib/detail-content';
import {
  resolveArticleDetailId,
  resolveArticleFeaturedId,
} from '@/lib/mappers/article-to-moderation';
import { buildArticleDetailHref } from '@/lib/mappers/article-to-story';
import { buildBlogDetailHref } from '@/lib/api/blog-config';
import type { ArticleApiItem } from '@/types/articles';

function formatAdminDate(iso?: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    // Already display-like (e.g. YYYY-MM-DD)
    if (/^\d{4}-\d{2}-\d{2}/.test(iso)) {
      const parsed = new Date(`${iso.slice(0, 10)}T12:00:00`);
      if (!Number.isNaN(parsed.getTime())) {
        return parsed.toLocaleDateString('en-GB', {
          day: 'numeric',
          month: 'short',
        });
      }
    }
    return iso;
  }
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
  });
}

/**
 * Prefer numeric `article_status` when present — list payloads often also
 * send a string `status` (e.g. "Submitted") that disagrees with the code.
 */
export function resolveAdminArticleStatus(
  item: Pick<ArticleApiItem, 'status' | 'article_status'>,
): ArticleApiItem['status'] | ArticleApiItem['article_status'] {
  if (typeof item.article_status === 'number') return item.article_status;
  return item.status ?? item.article_status;
}

export function mapArticleStatusToAdmin(
  status: ArticleApiItem['status'] | ArticleApiItem['article_status'],
): AdminStoryStatus {
  if (typeof status === 'number') {
    if (status === 4 || status === 0) return 'Draft';
    // Status 3 = moderation pending — editable until approved.
    if (status === 3) return 'Pending';
    if (status === 2) return 'Rejected';
    if (status === 1) return 'Published';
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
  if (normalized === 'published' || normalized === 'approved') {
    return 'Published';
  }
  return 'Published';
}

/** Map articles list item → admin management table row. */
export function mapArticleToAdminStoryRow(
  item: ArticleApiItem,
): AdminStoryRow | null {
  const detailId = resolveArticleDetailId(item);
  // Real list payloads often omit `id` and only send `article_id`.
  // Using String(item.id) alone made every row share `"undefined"`, so
  // checking one checkbox selected all rows.
  if (!detailId) return null;

  const articleId = resolveArticleFeaturedId(item) ?? undefined;
  const title = (item.title || item.article_title || 'Untitled').trim();
  const category = (
    item.category ||
    item.category_name ||
    item.tags?.[0] ||
    '—'
  ).trim();
  const createdBy = (
    item.authorName ||
    item.author_name ||
    '—'
  ).trim();

  const dateRaw = item.publishedAt || item.createdAt || item.posted_date;

  return {
    id: detailId,
    articleId,
    title,
    type: 'Article',
    category,
    createdBy,
    dateCreated: formatAdminDate(dateRaw),
    createdAtMs: parseAdminCreatedAtMs(dateRaw),
    status: mapArticleStatusToAdmin(resolveAdminArticleStatus(item)),
    views: '—',
    likes: '—',
  };
}

/** Id to use for `/articles/:id/engagement` (numeric article_id preferred). */
export function resolveAdminEngagementId(row: AdminStoryRow): string {
  if (
    typeof row.articleId === 'number' &&
    Number.isFinite(row.articleId) &&
    row.articleId > 0
  ) {
    return String(Math.trunc(row.articleId));
  }
  return row.id;
}

/** Format engagement counts for management Views/Likes columns. */
export function formatEngagementCount(
  count: number | null | undefined,
): string {
  if (count == null || !Number.isFinite(count)) return '—';
  const n = Math.max(0, Math.floor(count));
  if (n < 1000) return String(n);
  if (n < 10_000) {
    const compact = (n / 1000).toFixed(1).replace(/\.0$/, '');
    return `${compact}K`;
  }
  if (n < 1_000_000) return `${Math.round(n / 1000)}K`;
  const compact = (n / 1_000_000).toFixed(1).replace(/\.0$/, '');
  return `${compact}M`;
}

/** Apply GET /engagement counts onto an admin table row. */
export function applyEngagementToAdminRow(
  row: AdminStoryRow,
  engagement: { view_count?: number; like_count?: number } | null | undefined,
): AdminStoryRow {
  if (!engagement) return row;
  return {
    ...row,
    views: formatEngagementCount(engagement.view_count),
    likes: formatEngagementCount(engagement.like_count),
  };
}

/**
 * Public detail URL for the management table View action.
 * Article → articles API detail; Written Story → WP blog detail; Podcast → podcast.
 * Always tags `from=management` so detail breadcrumbs can return here.
 */
export function buildAdminStoryViewHref(row: AdminStoryRow): string | null {
  const id = row.id?.trim();
  if (!id || id === 'undefined' || id === 'null') return null;

  let href: string | null = null;
  switch (row.type) {
    case 'Article':
      href = buildArticleDetailHref(id);
      break;
    case 'Written Story': {
      const blogId = id.startsWith('written-') ? id.slice('written-'.length) : id;
      href = buildBlogDetailHref({ id: blogId });
      break;
    }
    case 'Podcast':
      href = getDetailRoute('podcast', id);
      break;
    default:
      // Reel / Media detail routes are not wired for admin listing yet.
      return null;
  }

  if (!href || href === '#') return href;
  const separator = href.includes('?') ? '&' : '?';
  return `${href}${separator}from=management`;
}

/** Map UI status filter → API `article_status` when a single status is selected. */
export function adminStatusToArticleStatus(
  statuses: string[],
): number | undefined {
  if (statuses.length !== 1) return undefined;
  if (statuses[0] === 'Draft') return 4;
  if (statuses[0] === 'Pending' || statuses[0] === 'Submitted') return 3;
  if (statuses[0] === 'Rejected') return 2;
  if (statuses[0] === 'Published') return 1;
  return undefined;
}
