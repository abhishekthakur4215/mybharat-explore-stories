import type { AdminStoryRow, AdminStoryStatus } from '@/data/admin-stories';
import { parseAdminCreatedAtMs } from '@/data/admin-stories';
import { BLOG_MODERATION_STATUS } from '@/lib/api/blog-moderation-config';
import type { BlogApiItem } from '@/types/blog';

function formatAdminBlogDate(iso?: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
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

export function mapBlogStatusToAdmin(
  status: number | string | null | undefined,
): AdminStoryStatus {
  const code = Number(status);
  if (
    code === BLOG_MODERATION_STATUS.unpublished ||
    code === BLOG_MODERATION_STATUS.draft
  ) {
    return 'Draft';
  }
  if (code === BLOG_MODERATION_STATUS.pending) return 'Pending';
  if (code === BLOG_MODERATION_STATUS.rejected) return 'Rejected';
  if (code === BLOG_MODERATION_STATUS.published) return 'Published';
  return 'Draft';
}

/**
 * Map UI status filter → WP `blog_status` array.
 * Empty filter → draft (0,4) + published + pending + rejected.
 */
export function adminStatusToBlogStatuses(
  statuses: string[],
): number[] | undefined {
  if (statuses.length !== 1) {
    return [
      BLOG_MODERATION_STATUS.unpublished,
      BLOG_MODERATION_STATUS.draft,
      BLOG_MODERATION_STATUS.published,
      BLOG_MODERATION_STATUS.pending,
      BLOG_MODERATION_STATUS.rejected,
    ];
  }
  if (statuses[0] === 'Draft') {
    return [
      BLOG_MODERATION_STATUS.unpublished,
      BLOG_MODERATION_STATUS.draft,
    ];
  }
  if (statuses[0] === 'Pending') return [BLOG_MODERATION_STATUS.pending];
  if (statuses[0] === 'Rejected') return [BLOG_MODERATION_STATUS.rejected];
  if (statuses[0] === 'Published') {
    return [BLOG_MODERATION_STATUS.published];
  }
  return [
    BLOG_MODERATION_STATUS.unpublished,
    BLOG_MODERATION_STATUS.draft,
    BLOG_MODERATION_STATUS.published,
    BLOG_MODERATION_STATUS.pending,
    BLOG_MODERATION_STATUS.rejected,
  ];
}

/** Map WP blog list item → admin management table row (type Written Story). */
export function mapBlogToAdminStoryRow(
  item: BlogApiItem,
): AdminStoryRow | null {
  const blogId = Number(item.blog_id);
  if (!Number.isFinite(blogId) || blogId <= 0) return null;

  const title = item.blog_title?.trim();
  if (!title) return null;

  // Prefix avoids id collisions with numeric article_ids in checkbox selection.
  return {
    id: `written-${Math.trunc(blogId)}`,
    title,
    type: 'Written Story',
    category: item.category_name?.trim() || '—',
    createdBy: item.author_name?.trim() || '—',
    dateCreated: formatAdminBlogDate(item.posted_date),
    createdAtMs: parseAdminCreatedAtMs(item.posted_date),
    status: mapBlogStatusToAdmin(item.blog_status),
    views: '—',
    likes: '—',
  };
}

export function mapBlogsToAdminStoryRows(items: BlogApiItem[]): AdminStoryRow[] {
  return items
    .map(mapBlogToAdminStoryRow)
    .filter((row): row is AdminStoryRow => row !== null);
}
