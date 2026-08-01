import type { AdminStoryRow, AdminStoryStatus } from '@/data/admin-stories';
import { getDetailRoute } from '@/lib/detail-content';
import { resolveArticleDetailId } from '@/lib/mappers/article-to-moderation';
import { buildArticleDetailHref } from '@/lib/mappers/article-to-story';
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

export function mapArticleStatusToAdmin(
  status: ArticleApiItem['status'] | ArticleApiItem['article_status'],
): AdminStoryStatus {
  if (typeof status === 'number') {
    if (status === 4 || status === 0) return 'Draft';
    if (status === 1) return 'Published';
    if (status === 3) return 'Submitted';
    return 'Draft';
  }

  const normalized = String(status ?? '')
    .trim()
    .toLowerCase();
  if (normalized === 'draft' || normalized === 'unpublished') return 'Draft';
  if (normalized === 'submitted' || normalized === 'pending') return 'Submitted';
  if (normalized === 'published' || normalized === 'approved') return 'Published';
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

  return {
    id: detailId,
    title,
    type: 'Written Story',
    category,
    createdBy,
    dateCreated: formatAdminDate(
      item.publishedAt || item.createdAt || item.posted_date,
    ),
    status: mapArticleStatusToAdmin(item.status ?? item.article_status),
    views: '—',
    likes: '—',
  };
}

/**
 * Public detail URL for the management table View action.
 * Written stories come from the articles API → `/articles/:id`.
 * Always tags `from=management` so detail breadcrumbs can return here.
 */
export function buildAdminStoryViewHref(row: AdminStoryRow): string | null {
  const id = row.id?.trim();
  if (!id || id === 'undefined' || id === 'null') return null;

  let href: string | null = null;
  switch (row.type) {
    case 'Written Story':
      href = buildArticleDetailHref(id);
      break;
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
  if (statuses[0] === 'Submitted') return 3;
  if (statuses[0] === 'Published') return 1;
  return undefined;
}
