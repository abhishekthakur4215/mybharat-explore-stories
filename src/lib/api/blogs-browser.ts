/**
 * Browser-side blog detail (ELK search API + CDN listing fallback).
 * Calls search API directly so POST /blogs is visible in DevTools.
 */
import {
  BLOG_LISTING_URL,
  BLOG_PUBLISHED_STATUS,
} from '@/lib/api/blog-config';
import { fetchBlogByIdFromSearchApi } from '@/lib/api/search-content';
import { getDetailByTypeAndId } from '@/lib/detail-content';
import { isStaticStorySlug, resolveBlogRouteId } from '@/lib/id-crypto';
import { mapBlogItemToDetailContent } from '@/lib/mappers/blog-to-detail';
import type { BlogApiItem, BlogListingResponse } from '@/types/blog';
import type { DetailPageContent } from '@/types/detail';

async function fetchPublishedBlogsInBrowser(): Promise<BlogApiItem[]> {
  const response = await fetch(BLOG_LISTING_URL, { cache: 'no-store' });
  if (!response.ok) return [];

  const listing = (await response.json()) as BlogListingResponse;
  return (listing.blogs ?? []).filter(
    (item) => item.blog_status === BLOG_PUBLISHED_STATUS,
  );
}

/** Load `/stories/[id]` detail from the browser (search API primary). */
export async function fetchStoryDetailInBrowser(
  id: string,
): Promise<DetailPageContent | null> {
  const staticContent = getDetailByTypeAndId('story', id);
  if (staticContent) return staticContent;

  if (isStaticStorySlug(id)) {
    return getDetailByTypeAndId('story', id);
  }

  const blogId = resolveBlogRouteId(id);
  if (!blogId) return null;

  let blog = await fetchBlogByIdFromSearchApi(blogId);

  let blogs: BlogApiItem[] = [];
  try {
    blogs = await fetchPublishedBlogsInBrowser();
  } catch (error) {
    console.warn(
      '[blogs] Browser listing fetch failed:',
      error instanceof Error ? error.message : error,
    );
  }

  if (!blog) {
    blog = blogs.find((item) => item.blog_id === blogId) ?? null;
  } else if (!blogs.some((item) => item.blog_id === blogId)) {
    blogs = [...blogs, blog];
  }

  if (!blog) return null;

  return mapBlogItemToDetailContent(blog, blogs);
}
