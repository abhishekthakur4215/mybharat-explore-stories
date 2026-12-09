import type { AdminStoryRow, AdminStoryStatus } from '@/data/admin-stories';
import { parseAdminCreatedAtMs } from '@/data/admin-stories';
import { adminContentTypeToQueryParam } from '@/lib/admin/my-stories-type';
import {
  formatIstAdminDateOnly,
  resolveArticleDateRaw,
} from '@/lib/datetime/ist';
import { getDetailRoute } from '@/lib/detail-content';
import { getGalleryDetailRoute } from '@/lib/gallery-detail';
import { getVideoDetailRoute } from '@/lib/video-detail';
import {
  resolveArticleDetailId,
  resolveArticleFeaturedId,
} from '@/lib/mappers/article-to-moderation';
import { buildArticleDetailHref } from '@/lib/mappers/article-to-story';
import { parseTagNamesFromApi } from '@/lib/mappers/tag-fields';
import { buildBlogDetailHref } from '@/lib/api/blogs';
import type { ArticleApiItem } from '@/types/articles';

/** Prefer numeric `article_status` when present — list payloads often also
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
    if (status === 4) return 'Draft';
    if (status === 0) return 'Unpublished';
    // Status 3 = moderation pending — editable until approved.
    if (status === 3) return 'Pending';
    if (status === 2) return 'Rejected';
    if (status === 1) return 'Published';
    return 'Draft';
  }

  const normalized = String(status ?? '')
    .trim()
    .toLowerCase();
  if (normalized === 'draft') return 'Draft';
  if (normalized === 'unpublished') return 'Unpublished';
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
  const tagNames = parseTagNamesFromApi(item);
  const category = (
    item.category ||
    item.category_name ||
    tagNames[0] ||
    '—'
  ).trim();
  const createdBy = (
    item.authorName ||
    item.author_name ||
    '—'
  ).trim();

  const dateRaw = resolveArticleDateRaw(item);

  const status = mapArticleStatusToAdmin(resolveAdminArticleStatus(item));
  const isPublished = status === 'Published';

  return {
    id: detailId,
    articleId,
    title,
    type: 'Article',
    category,
    createdBy,
    dateCreated: formatIstAdminDateOnly(dateRaw),
    createdAtMs: parseAdminCreatedAtMs(dateRaw),
    status,
    views: isPublished ? formatEngagementCount(item.engagement?.view_count) : '—',
    likes: isPublished ? formatEngagementCount(item.engagement?.like_count) : '—',
  };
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

/**
 * Public detail URL for the management table View action.
 * Article → articles API detail; Blog → WP blog detail; Podcast → podcast.
 * Always tags `from=management` (and `type=`) so detail breadcrumbs can return
 * to the same Content Type on My Stories.
 */
export function buildAdminStoryViewHref(row: AdminStoryRow): string | null {
  const id = row.id?.trim();
  if (!id || id === 'undefined' || id === 'null') return null;

  let href: string | null = null;
  switch (row.type) {
    case 'Article':
      href = buildArticleDetailHref(id);
      break;
    case 'Blog': {
      const blogId = id.startsWith('written-') ? id.slice('written-'.length) : id;
      href = buildBlogDetailHref({ id: blogId });
      break;
    }
    case 'Podcast':
      href = getDetailRoute('podcast', id);
      break;
    case 'Reel':
      // Public reel detail page (`/moments/[id]`), same pattern as podcasts.
      href = getDetailRoute('moment', id);
      break;
    case 'Media':
      href =
        row.mediaType === 'video_gallery'
          ? getVideoDetailRoute(id)
          : getGalleryDetailRoute(id);
      break;
    default:
      return null;
  }

  if (!href || href === '#') return href;
  const separator = href.includes('?') ? '&' : '?';
  const typeParam = adminContentTypeToQueryParam(row.type);
  const typeQuery = typeParam ? `&type=${typeParam}` : '';
  return `${href}${separator}from=management${typeQuery}`;
}

/** Map UI status filter → API `article_status` when a single status is selected. */
export function adminStatusToArticleStatus(
  statuses: string[],
): number | undefined {
  if (statuses.length !== 1) return undefined;
  if (statuses[0] === 'Draft') return 4;
  if (statuses[0] === 'Unpublished') return 0;
  if (statuses[0] === 'Pending' || statuses[0] === 'Submitted') return 3;
  if (statuses[0] === 'Rejected') return 2;
  if (statuses[0] === 'Published') return 1;
  return undefined;
}
