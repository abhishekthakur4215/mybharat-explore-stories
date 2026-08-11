/**
 * Blog moderation WP APIs (same as mybharat_blog_frontend dashboard).
 * Config-driven — do not hardcode URLs in components.
 */
import { BLOG_WP_API_BASE_URL as SHARED_BLOG_WP_API_BASE_URL } from '@/constants/constants';

const WP_API_BASE_RAW = SHARED_BLOG_WP_API_BASE_URL;

export const BLOG_WP_API_BASE = WP_API_BASE_RAW.replace(/\/$/, '');

/**
 * Dev-only WP token fallback when cookie `token` is unavailable (localhost).
 * Production builds always use cookie-only auth — value is '' at `next build` time.
 */
export const BLOG_WP_API_TOKEN =
  process.env.NODE_ENV === 'production'
    ? ''
    : process.env.NEXT_PUBLIC_WP_API_TOKEN?.trim() || '';

export const BLOG_MODERATION_REVALIDATE_SECONDS = Number(
  process.env.BLOG_MODERATION_REVALIDATE_SECONDS ?? 60,
);

/** Default page size for fetch-blog-list (`offset` field = page size in WP API). */
export const BLOG_MODERATION_PAGE_SIZE = Number(
  process.env.BLOG_MODERATION_PAGE_SIZE ?? 100,
);

/** Safety cap when paging through large moderation lists. */
export const BLOG_MODERATION_MAX_PAGES = Number(
  process.env.BLOG_MODERATION_MAX_PAGES ?? 50,
);

export const BLOG_MODERATION_REST = {
  fetchBlogList: '/fetch-blog-list',
  fetchBlogKpi: '/fetch-blog-kpi',
  updateBlog: '/update-blog',
  fetchBlogDetails: '/fetch-blog-details',
  postBlog: '/post-blog',
  fetchBlogEngagement: '/fetch-blog-engagement',
  recordBlogView: '/record-blog-view',
  addBlogLike: '/add-blog-like',
  removeBlogLike: '/remove-blog-like',
} as const;

/**
 * Blog moderation statuses (WordPress Voices / mybharat v1):
 * 1 = published, 0 = unpublished, 2 = rejected, 3 = pending, 4 = draft (post-blog copy)
 */
export const BLOG_MODERATION_STATUS = {
  unpublished: 0,
  published: 1,
  rejected: 2,
  pending: 3,
  draft: 4,
} as const;

export type BlogModerationStatusCode =
  (typeof BLOG_MODERATION_STATUS)[keyof typeof BLOG_MODERATION_STATUS];

export function isBlogWpApiConfigured(): boolean {
  return Boolean(BLOG_WP_API_BASE);
}

export function buildBlogWpUrl(path: string): string {
  if (!BLOG_WP_API_BASE) {
    throw new Error(
      'NEXT_PUBLIC_WORDPRESS_BASE_URL is not configured',
    );
  }
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${BLOG_WP_API_BASE}${normalized}`;
}
