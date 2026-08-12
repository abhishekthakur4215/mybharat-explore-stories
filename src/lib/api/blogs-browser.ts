/**
 * Browser-side blog detail (ELK search API + CDN listing fallback).
 * Uses a same-origin proxy so the detail fetch is visible in DevTools while
 * the upstream SEARCH_API_BASE_URL remains server-side configuration.
 */
import { withAppBasePath } from '@/constants/constants';
import {
  BLOG_LISTING_URL,
  BLOG_PUBLISHED_STATUS,
} from '@/lib/api/blog-config';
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

async function fetchBlogDetailViaProxy(blogId: number): Promise<BlogApiItem | null> {
  const response = await fetch(withAppBasePath('/api/blogs/fetch-blog-detail'), {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ blog_id: blogId }),
    cache: 'no-store',
  });

  if (response.status === 404) return null;
  if (!response.ok) {
    throw new Error(`Blog detail request failed (${response.status})`);
  }

  const payload = (await response.json()) as { blog?: BlogApiItem };
  return payload.blog ?? null;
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

  let blog = await fetchBlogDetailViaProxy(blogId);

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
