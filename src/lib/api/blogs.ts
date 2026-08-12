import {
  BLOG_LISTING_URL,
  BLOG_REVALIDATE_SECONDS,
  BLOG_PUBLISHED_STATUS,
} from '@/lib/api/blog-config';
import { fetchBlogByIdFromSearchApi } from '@/lib/api/search-content';
import { fetchWithTimeout } from '@/lib/fetch-with-timeout';
import {
  encodeBlogIdParam,
  isStaticStorySlug,
  resolveBlogRouteId,
} from '@/lib/id-crypto';
import { mapBlogItemToDetailContent } from '@/lib/mappers/blog-to-detail';
import { mapBlogItemsToCards } from '@/lib/mappers/blog-to-story';
import { getDetailByTypeAndId, getAllDetailIds } from '@/lib/detail-content';
import type { BlogApiItem, BlogListingResponse, BlogStoryCard } from '@/types/blog';
import type { DetailPageContent } from '@/types/detail';

export async function fetchBlogListing(): Promise<BlogListingResponse> {
  const response = await fetchWithTimeout(BLOG_LISTING_URL, {
    next: { revalidate: BLOG_REVALIDATE_SECONDS },
  });

  if (!response.ok) {
    throw new Error(`Blog listing request failed with status ${response.status}`);
  }

  return response.json() as Promise<BlogListingResponse>;
}

export async function getPublishedBlogs(): Promise<BlogApiItem[]> {
  const listing = await fetchBlogListing();
  return (listing.blogs ?? []).filter(
    (item) => item.blog_status === BLOG_PUBLISHED_STATUS,
  );
}

export async function getBlogById(id: string): Promise<BlogApiItem | null> {
  const blogId = resolveBlogRouteId(id);
  if (!blogId) return null;

  const blogs = await getPublishedBlogs();
  const fromListing = blogs.find((item) => item.blog_id === blogId);
  if (fromListing) return fromListing;

  return fetchBlogByIdFromSearchApi(blogId);
}

export async function getBlogStoryCards(): Promise<BlogStoryCard[]> {
  try {
    const listing = await fetchBlogListing();
    return mapBlogItemsToCards(listing.blogs ?? []);
  } catch (error) {
    console.error('[blogs] Failed to load blog listing:', error);
    return [];
  }
}

export async function getStoryDetailContent(
  id: string,
): Promise<DetailPageContent | null> {
  const staticContent = getDetailByTypeAndId('story', id);
  if (staticContent) return staticContent;

  if (isStaticStorySlug(id)) {
    return getDetailByTypeAndId('story', id);
  }

  const blogId = resolveBlogRouteId(id);
  if (!blogId) return null;

  try {
    let blog = await fetchBlogByIdFromSearchApi(blogId);

    let blogs: BlogApiItem[] = [];
    try {
      blogs = await getPublishedBlogs();
    } catch (listingError) {
      console.error('[blogs] Listing unavailable for detail lookup:', listingError);
    }

    if (!blog) {
      blog = blogs.find((item) => item.blog_id === blogId) ?? null;
    } else if (!blogs.some((item) => item.blog_id === blogId)) {
      blogs = [...blogs, blog];
    }

    if (!blog) return null;

    return mapBlogItemToDetailContent(blog, blogs);
  } catch (error) {
    console.error(`[blogs] Failed to load story detail for id=${id}:`, error);
    return null;
  }
}

export async function getAllStoryDetailIds(): Promise<string[]> {
  const staticIds = getAllDetailIds('story');

  try {
    const blogs = await getPublishedBlogs();
    const blogIds = blogs.map((item) => encodeBlogIdParam(item.blog_id));
    return [...new Set([...staticIds, ...blogIds])];
  } catch {
    return staticIds;
  }
}
