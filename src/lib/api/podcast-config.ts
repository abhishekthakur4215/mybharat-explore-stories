/**
 * Config for public Podcasts of Young India APIs (read-only).
 * Same layered pattern as blogs: CDN base → listing URL, never hardcode in components.
 * Admin create/update/upload curls are intentionally not wired here.
 */
import {
  COMMON_CDN_BASE_URL,
  PODCAST_API_BASE_URL as SHARED_PODCAST_API_BASE_URL,
  PODCAST_CDN_BASE_URL as SHARED_PODCAST_CDN_BASE_URL,
} from '@/constants/constants';

const PODCAST_API_BASE_RAW = SHARED_PODCAST_API_BASE_URL;

export const PODCAST_API_BASE = PODCAST_API_BASE_RAW.replace(/\/$/, '');

/** Live WordPress / CDN hosts used by mybharat.gov.in/pages/podcasts/ */
const PODCAST_CDN_BASE_RAW =
  SHARED_PODCAST_CDN_BASE_URL || COMMON_CDN_BASE_URL || 'https://cdn-wp.mybharats.in';

export const PODCAST_CDN_BASE = PODCAST_CDN_BASE_RAW.replace(/\/$/, '');

/**
 * Default CDN listing path (blogs-style).
 * Prefer setting only NEXT_PUBLIC_PODCAST_CDN_BASE_URL; full URL is composed here.
 */
export const PODCAST_LISTING_PATH =
  process.env.NEXT_PUBLIC_PODCAST_LISTING_PATH?.trim() ||
  '/podcast/wp-content/uploads/podcast_listing.json';

/**
 * Full listing URL — optional override, otherwise CDN base + path (same as blogs).
 * When the JSON file is not published yet, fetch falls through to API / public AJAX.
 */
export const PODCAST_LISTING_URL =
  process.env.NEXT_PUBLIC_PODCAST_LISTING_URL?.trim() ||
  `${PODCAST_CDN_BASE}${PODCAST_LISTING_PATH}`;

/** Server-only token for `list-podcasts` (auth required by plugin). */
export const PODCAST_API_TOKEN = process.env.PODCAST_API_TOKEN?.trim() || '';

export const PODCAST_REVALIDATE_SECONDS = Number(
  process.env.PODCAST_REVALIDATE_SECONDS ?? 300,
);

export const PODCAST_SECTION_LIMIT = Number(
  process.env.PODCAST_SECTION_LIMIT ?? 6,
);

/**
 * Over-fetch multiplier for homepage carousel candidates so detail filtering
 * can still fill `PODCAST_SECTION_LIMIT` after dropping missing-detail rows.
 */
export const PODCAST_CANDIDATE_MULTIPLIER = Number(
  process.env.PODCAST_CANDIDATE_MULTIPLIER ?? 3,
);

export const PODCAST_FALLBACK_IMAGE = '/images/podcasts/podcast-1.jpg';

export const PODCAST_DESCRIPTION_MAX_LENGTH = 160;

export const PODCAST_DETAIL_PATH_PATTERN =
  process.env.NEXT_PUBLIC_PODCAST_DETAIL_PATH_PATTERN ??
  '/success-stories/podcasts/{id}';

export const PODCAST_REST = {
  getPodcast: '/wp-json/mybpm/v1/get-podcast',
  getPodcastAdmin: '/wp-json/mybpm/v1/get-detail-admin',
  getPodcastSeo: '/wp-json/mybpm/v1/get-podcast-detail-seo',
  listPodcasts: '/wp-json/mybpm/v1/list-podcasts',
  changePodcastStatus: '/wp-json/mybpm/v1/change-podcast-status',
  /** Public load-more used by the live podcasts page (no token). */
  loadMoreAjax: '/wp-admin/admin-ajax.php',
} as const;

export const PODCAST_MODERATION_STATUS = {
  active: 'active',
  inactive: 'inactive',
  draft: 'draft',
} as const;

export const PODCAST_MODERATION_PAGE_SIZE = Number(
  process.env.NEXT_PUBLIC_PODCAST_MODERATION_PAGE_SIZE ?? 100,
);

export function isPodcastApiConfigured(): boolean {
  return Boolean(PODCAST_API_BASE);
}

export function getPodcastCdnHostname(): string {
  try {
    return new URL(PODCAST_CDN_BASE).hostname;
  } catch {
    return 'cdn-wp.mybharats.in';
  }
}

export function getPodcastApiHostname(): string | null {
  if (!PODCAST_API_BASE) return null;
  try {
    return new URL(PODCAST_API_BASE).hostname;
  } catch {
    return null;
  }
}

export function buildPodcastMediaUrl(
  path: string,
  fallback = PODCAST_FALLBACK_IMAGE,
): string {
  if (!path) return fallback;
  if (path.startsWith('http://') || path.startsWith('https://')) return path;

  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${PODCAST_CDN_BASE}${normalized}`;
}

export function buildPodcastDetailHref(id: string): string {
  return PODCAST_DETAIL_PATH_PATTERN.replace('{id}', encodeURIComponent(id));
}

export function buildPodcastRestUrl(
  path: string,
  query?: Record<string, string | number | undefined>,
): string {
  if (!PODCAST_API_BASE) {
    throw new Error('NEXT_PUBLIC_PODCAST_API_BASE_URL is not configured');
  }

  const url = new URL(`${PODCAST_API_BASE}${path}`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === '') continue;
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}
