/**
 * Config for public Podcasts of Young India APIs (read-only).
 * Same layered pattern as blogs: CDN base → listing URL, never hardcode in components.
 * Admin create/update/upload curls are intentionally not wired here.
 *
 * IMPORTANT: homepage listing runs on the **server**. Prefer `PODCAST_API_BASE_URL`
 * (no NEXT_PUBLIC_) so Docker/runtime env works after deploy. `NEXT_PUBLIC_*` is
 * baked at `next build` — runtime-only NEXT_PUBLIC on beta will NOT update the bundle.
 */
import {
  COMMON_CDN_BASE_URL,
  PODCAST_CDN_BASE_URL as SHARED_PODCAST_CDN_BASE_URL,
} from '@/constants/constants';

const DEFAULT_PODCAST_API_BASE = 'https://wp-podcasts.mybharats.in';

function firstNonEmpty(...values: Array<string | undefined>): string {
  for (const value of values) {
    const trimmed = value?.trim();
    if (trimmed) return trimmed;
  }
  return '';
}

/**
 * Resolve WordPress origin at call time (runtime-safe for server fetches).
 * Do NOT fall back to NEXT_PUBLIC_YUVA_BASE_URL / platform host — that is the
 * yuva site (e.g. yuva-beta.mybharats.in), not the podcast WordPress plugin host.
 * Wrong fallback caused browser AJAX to hit `/wp-admin/admin-ajax.php` on yuva
 * and return empty → static “My Journey” cards stayed on beta.
 */
export function resolvePodcastApiBase(): string {
  return firstNonEmpty(
    process.env.PODCAST_API_BASE_URL,
    process.env.NEXT_PUBLIC_PODCAST_API_BASE_URL,
    DEFAULT_PODCAST_API_BASE,
  ).replace(/\/$/, '');
}

/** @deprecated Prefer `resolvePodcastApiBase()` for server fetches. */
export const PODCAST_API_BASE = resolvePodcastApiBase();

/** Live WordPress / CDN hosts used by mybharat.gov.in/pages/podcasts/ */
const PODCAST_CDN_BASE_RAW =
  SHARED_PODCAST_CDN_BASE_URL ||
  COMMON_CDN_BASE_URL ||
  'https://cdn-wp.mybharats.in';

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

/**
 * In-app path for Next.js `Link` (do NOT include `basePath` — Next adds
 * `/success-stories` automatically). Wrong pattern caused
 * `/success-stories/success-stories/podcasts/...` on beta.
 */
export const PODCAST_DETAIL_PATH_PATTERN =
  process.env.NEXT_PUBLIC_PODCAST_DETAIL_PATH_PATTERN?.trim() ||
  '/podcasts/{id}';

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
  return Boolean(resolvePodcastApiBase());
}

export function getPodcastCdnHostname(): string {
  try {
    return new URL(PODCAST_CDN_BASE).hostname;
  } catch {
    return 'cdn-wp.mybharats.in';
  }
}

export function getPodcastApiHostname(): string | null {
  const base = resolvePodcastApiBase();
  if (!base) return null;
  try {
    return new URL(base).hostname;
  } catch {
    return null;
  }
}

/**
 * YouTube `sddefault` / `hqdefault` / `mqdefault` / `default` are 4:3 frames with
 * letterboxed 16:9 content (black bars). Prefer `maxresdefault` (1280×720) so
 * detail covers and carousel cards fill without bars.
 */
function preferYouTubeMaxResThumbnail(url: string): string {
  return url.replace(
    /((?:img\.youtube\.com|i\.ytimg\.com)\/vi\/[^/]+)\/(?:default|mqdefault|hqdefault|sddefault)(\.jpg)/i,
    '$1/maxresdefault$2',
  );
}

export function buildPodcastMediaUrl(
  path: string,
  fallback = PODCAST_FALLBACK_IMAGE,
): string {
  if (!path) return fallback;
  if (path.startsWith('http://') || path.startsWith('https://')) {
    return preferYouTubeMaxResThumbnail(path);
  }

  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${PODCAST_CDN_BASE}${normalized}`;
}

export function buildPodcastDetailHref(id: string): string {
  const pattern = PODCAST_DETAIL_PATH_PATTERN.replace(
    /^\/success-stories(?=\/)/,
    '',
  );
  return pattern.replace('{id}', encodeURIComponent(id));
}

export function buildPodcastRestUrl(
  path: string,
  query?: Record<string, string | number | undefined>,
): string {
  const base = resolvePodcastApiBase();
  if (!base) {
    throw new Error('PODCAST_API_BASE_URL is not configured');
  }

  const url = new URL(`${base}${path}`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === '') continue;
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}
