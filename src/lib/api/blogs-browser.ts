import { fetchBlogByIdFromSearchApi } from '@/lib/api/search-content';
import { resolveBlogRouteId } from '@/lib/id-crypto';
import { mapBlogItemToDetailContent } from '@/lib/mappers/blog-to-detail';
import type { DetailPageContent } from '@/types/detail';

export async function fetchStoryDetailFromElkInBrowser(
  id: string,
): Promise<DetailPageContent | null> {
  const blogId = resolveBlogRouteId(id);
  if (!blogId) return null;

  const blog = await fetchBlogByIdFromSearchApi(blogId);
  return blog ? mapBlogItemToDetailContent(blog, [blog]) : null;
}
