import type { AdminStoryRow } from '@/data/admin-stories';
import { resolveAdminWrittenStoryBlogId } from '@/lib/admin/edit-hrefs';
import { getBlogEngagementBatchBrowser } from '@/lib/api/blog-engagement-client';
import { formatEngagementCount } from '@/lib/mappers/article-to-admin-row';

function resolveBlogRowId(row: AdminStoryRow): number {
  return row.blogId ?? resolveAdminWrittenStoryBlogId(row.id);
}

async function enrichBlogRows(rows: AdminStoryRow[]): Promise<AdminStoryRow[]> {
  if (rows.length === 0) return rows;

  const blogIds = [
    ...new Set(
      rows
        .map((row) => resolveBlogRowId(row))
        .filter((id) => id > 0),
    ),
  ];
  if (blogIds.length === 0) return rows;

  try {
    const engagementById = await getBlogEngagementBatchBrowser(blogIds);
    return rows.map((row) => {
      if (row.type !== 'Blog' || row.status !== 'Published') return row;
      const blogId = resolveBlogRowId(row);
      const engagement = engagementById.get(blogId);
      if (!engagement) return row;
      return {
        ...row,
        views: formatEngagementCount(engagement.view_count),
        likes: formatEngagementCount(engagement.like_count),
      };
    });
  } catch {
    return rows;
  }
}

/** Fetches live view/like counts for written stories only. */
export async function enrichAdminStoryRowsWithEngagement(
  rows: AdminStoryRow[],
): Promise<AdminStoryRow[]> {
  const blogRows = rows.filter((row) => row.type === 'Blog');
  const otherRows = rows.filter(
    (row) => row.type !== 'Blog',
  );

  const enrichedBlogs = await enrichBlogRows(blogRows);

  const byId = new Map<string, AdminStoryRow>();
  for (const row of [...enrichedBlogs, ...otherRows]) {
    byId.set(row.id, row);
  }

  return rows.map((row) => byId.get(row.id) ?? row);
}
