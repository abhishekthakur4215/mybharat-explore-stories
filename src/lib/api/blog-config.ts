/**
 * Single source of truth for all blog/CDN API configuration.
 * Change URLs, limits, and patterns here — never hardcode in components.
 */
import { BLOG_CDN_BASE_URL as SHARED_BLOG_CDN_BASE_URL } from '@/constants/constants';
import {
  encodeBlogIdParam,
  resolveBlogIdParam,
} from '@/lib/id-crypto';

const BLOG_CDN_BASE_RAW = SHARED_BLOG_CDN_BASE_URL || 'https://cdn-beta.mybharats.in';

export const BLOG_CDN_BASE = BLOG_CDN_BASE_RAW.replace(/\/$/, '');

export const BLOG_LISTING_PATH = '/blogs/wp-content/uploads/blog_listing.json';

export const BLOG_LISTING_URL =
  process.env.NEXT_PUBLIC_BLOG_LISTING_URL ??
  `${BLOG_CDN_BASE}${BLOG_LISTING_PATH}`;

export const BLOG_REVALIDATE_SECONDS = Number(
  process.env.BLOG_REVALIDATE_SECONDS ?? 300,
);

export const BLOG_PUBLISHED_STATUS = 1;

/** Fallback category label when WP omits `category_name`. */
export const DEFAULT_BLOG_TAG = 'Blog';

export const BLOG_DESCRIPTION_MAX_LENGTH = 100;

export const BLOG_FALLBACK_IMAGE = '/images/featured/story-1.jpg';

/** How many cards each landing section consumes from the listing. */
export const BLOG_SECTION_LIMITS = {
  featured: Number(process.env.BLOG_FEATURED_LIMIT ?? 3),
  changeSide: Number(process.env.BLOG_CHANGE_SIDE_LIMIT ?? 2),
} as const;

/**
 * Internal detail route pattern. Placeholders: {id}, {postCode}
 * Override via NEXT_PUBLIC_BLOG_DETAIL_PATH_PATTERN
 */
export const BLOG_DETAIL_PATH_PATTERN =
  process.env.NEXT_PUBLIC_BLOG_DETAIL_PATH_PATTERN ??
  '/stories/{id}';

/**
 * Optional external detail URL (e.g. main MY Bharat blog reader).
 * When set AND blogPostCode exists, this takes priority.
 * Placeholder: {postCode}
 */
const BLOG_EXTERNAL_DETAIL_URL =
  process.env.NEXT_PUBLIC_BLOG_EXTERNAL_DETAIL_URL ?? '';

export function getBlogCdnHostname(): string {
  try {
    return new URL(BLOG_CDN_BASE).hostname;
  } catch {
    return 'cdn-beta.mybharats.in';
  }
}

/** Join CDN base with a relative API path (e.g. blog_cover_image). */
export function buildCdnUrl(path: string, fallback = BLOG_FALLBACK_IMAGE): string {
  if (!path) return fallback;
  if (path.startsWith('http://') || path.startsWith('https://')) return path;

  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${BLOG_CDN_BASE}${normalized}`;
}

/** Public `/stories/{id}` segment — obfuscated when id is numeric. */
export function publicBlogRouteSegment(id: string | number): string {
  const numeric = resolveBlogIdParam(String(id));
  if (numeric > 0) return encodeBlogIdParam(numeric);
  const raw = String(id).trim();
  return raw ? encodeURIComponent(raw) : "";
}

/** Build the detail-page href for a blog card — one function, all sections. */
export function buildBlogDetailHref(blog: {
  id: string;
  blogPostCode?: number;
}): string {
  if (BLOG_EXTERNAL_DETAIL_URL && blog.blogPostCode) {
    return BLOG_EXTERNAL_DETAIL_URL.replace(
      '{postCode}',
      String(blog.blogPostCode),
    );
  }

  const publicId = publicBlogRouteSegment(blog.id);
  const numericId = resolveBlogIdParam(blog.id);
  const postCode = String(
    blog.blogPostCode ?? (numericId > 0 ? numericId : blog.id),
  );
  return BLOG_DETAIL_PATH_PATTERN.replace('{id}', publicId).replace(
    '{postCode}',
    postCode,
  );
}
