import type { AdminStoryRow } from '@/data/admin-stories';
import { resolveAdminWrittenStoryBlogId } from '@/lib/admin/edit-hrefs';
import { getArticleEngagementBrowser } from '@/lib/api/articles-engagement-browser';
import { getBlogEngagementBatchBrowser } from '@/lib/api/blog-engagement-browser';
import { formatEngagementCount } from '@/lib/mappers/article-to-admin-row';

function resolveBlogRowId(row: AdminStoryRow): number {
  return row.blogId ?? resolveAdminWrittenStoryBlogId(row.id);
}

async function enrichArticleRow(row: AdminStoryRow): Promise<AdminStoryRow> {
  const articleId = row.articleId;
  if (row.type !== 'Article' || !articleId) return row;

  try {
    const engagement = await getArticleEngagementBrowser(articleId);
    return {
      ...row,
      views: formatEngagementCount(engagement.view_count),
      likes: formatEngagementCount(engagement.like_count),
    };
  } catch {
    return row;
  }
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
      if (row.type !== 'Written Story') return row;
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

/** Fetches live view/like counts — list APIs omit engagement. */
export async function enrichAdminStoryRowsWithEngagement(
  rows: AdminStoryRow[],
): Promise<AdminStoryRow[]> {
  const articleRows = rows.filter((row) => row.type === 'Article');
  const blogRows = rows.filter((row) => row.type === 'Written Story');
  const otherRows = rows.filter(
    (row) => row.type !== 'Article' && row.type !== 'Written Story',
  );

  const [enrichedArticles, enrichedBlogs] = await Promise.all([
    Promise.all(articleRows.map(enrichArticleRow)),
    enrichBlogRows(blogRows),
  ]);

  const byId = new Map<string, AdminStoryRow>();
  for (const row of [...enrichedArticles, ...enrichedBlogs, ...otherRows]) {
    byId.set(row.id, row);
  }

  return rows.map((row) => byId.get(row.id) ?? row);
}
