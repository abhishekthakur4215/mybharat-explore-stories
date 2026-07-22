import {
  BLOG_DESCRIPTION_MAX_LENGTH,
  BLOG_FALLBACK_IMAGE,
  BLOG_PUBLISHED_STATUS,
  DEFAULT_BLOG_TAG,
  buildBlogDetailHref,
  buildCdnUrl,
} from '@/lib/api/blog-config';
import type { BlogApiItem, BlogStoryCard } from '@/types/blog';

export function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export function truncateText(
  text: string,
  max = BLOG_DESCRIPTION_MAX_LENGTH,
): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max).trimEnd()}…`;
}

export function formatBlogDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;

  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function mapBlogItemToCard(item: BlogApiItem): BlogStoryCard | null {
  const title = item.blog_title?.trim();
  if (!title) return null;

  const id = String(item.blog_id);
  const plainDescription = truncateText(stripHtml(item.blog_description ?? ''));
  const blogPostCode = item.blog_post_code;

  const location = item.author_address?.trim() || undefined;

  return {
    id,
    tag: item.category_name?.trim() || DEFAULT_BLOG_TAG,
    title,
    description: plainDescription,
    author: item.author_name?.trim() || 'MY Bharat',
    date: formatBlogDate(item.posted_date),
    imageSrc: buildCdnUrl(item.blog_cover_image, BLOG_FALLBACK_IMAGE),
    imageAlt: title,
    location,
    blogPostCode,
    href: buildBlogDetailHref({ id, blogPostCode }),
  };
}

export function mapBlogItemsToCards(items: BlogApiItem[]): BlogStoryCard[] {
  return items
    .filter((item) => item.blog_status === BLOG_PUBLISHED_STATUS)
    .sort(
      (left, right) =>
        new Date(right.posted_date).getTime() -
        new Date(left.posted_date).getTime(),
    )
    .map(mapBlogItemToCard)
    .filter((item): item is BlogStoryCard => item !== null);
}
