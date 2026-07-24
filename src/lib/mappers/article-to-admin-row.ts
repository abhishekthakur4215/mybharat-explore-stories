import type { AdminStoryRow, AdminStoryStatus } from '@/data/admin-stories';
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
export function mapArticleToAdminStoryRow(item: ArticleApiItem): AdminStoryRow {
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
    id: String(item.id),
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
