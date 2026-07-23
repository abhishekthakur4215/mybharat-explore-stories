import {
  BLOG_LISTING_URL,
  BLOG_REVALIDATE_SECONDS,
  BLOG_PUBLISHED_STATUS,
} from '@/lib/api/blog-config';
import { fetchWithTimeout } from '@/lib/fetch-with-timeout';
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
  const blogs = await getPublishedBlogs();
  return blogs.find((item) => String(item.blog_id) === id) ?? null;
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

  try {
    const blogs = await getPublishedBlogs();
    const blog = blogs.find((item) => String(item.blog_id) === id);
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
    const blogIds = blogs.map((item) => String(item.blog_id));
    return [...new Set([...staticIds, ...blogIds])];
  } catch {
    return staticIds;
  }
}
