function trimTrailingSlash(value: string): string {
  return value.replace(/\/$/, '');
}

/** Main MY Bharat platform origin for auth redirects and external nav links. */
export const PLATFORM_BASE_URL = trimTrailingSlash(
  process.env.NEXT_PUBLIC_BASE_URL ?? '',
);

/** Client API origin for youth profile and auth-related calls. */
export const APP_API_BASE_URL = trimTrailingSlash(
  process.env.NEXT_PUBLIC_API_BASE_URL ?? '',
);

/** Shared CDN origin for header/footer assets and other common media. */
export const COMMON_CDN_BASE_URL = trimTrailingSlash(
  process.env.NEXT_PUBLIC_CDN_BASE_URL ??
    process.env.NEXT_PUBLIC_BLOG_CDN_BASE_URL ??
    'https://cdn-beta.mybharats.in',
);

/** Blog CDN origin used by listing JSON and blog-hosted media. */
export const BLOG_CDN_BASE_URL = trimTrailingSlash(
  process.env.NEXT_PUBLIC_BLOG_CDN_BASE_URL ?? COMMON_CDN_BASE_URL,
);

/** Podcast API origin for public podcast endpoints (AJAX / REST). */
export const PODCAST_API_BASE_URL = trimTrailingSlash(
  process.env.NEXT_PUBLIC_PODCAST_API_BASE_URL ??
    // Never fall back to YUVA/platform host — different service from podcast WP.
    'https://wp-podcasts.mybharats.in',
);

/** Podcast CDN origin for podcast media and listing JSON. */
export const PODCAST_CDN_BASE_URL = trimTrailingSlash(
  process.env.NEXT_PUBLIC_PODCAST_CDN_BASE_URL ?? COMMON_CDN_BASE_URL,
);

const WP_JSON_MYBHARAT_V1 = '/wp-json/mybharat/v1';

/**
 * WP REST prefix for Voices APIs.
 * Host comes from `NEXT_PUBLIC_WORDPRESS_BASE_URL` (e.g. https://ws-beta.mybharats.in/)
 * → `https://ws-beta.mybharats.in/wp-json/mybharat/v1`.
 * Falls back to `NEXT_PUBLIC_WP_API_BASE_URL` when the host env is unset.
 */
export function resolveBlogWpApiBaseUrl(
  wordpressHost = process.env.NEXT_PUBLIC_WORDPRESS_BASE_URL,
  apiBase = process.env.NEXT_PUBLIC_WP_API_BASE_URL,
): string {
  const host = trimTrailingSlash(wordpressHost?.trim() ?? '');
  if (host) {
    return host.endsWith(WP_JSON_MYBHARAT_V1)
      ? host
      : `${host}${WP_JSON_MYBHARAT_V1}`;
  }
  return trimTrailingSlash(apiBase?.trim() ?? '');
}

/** WordPress Voices API origin (`…/wp-json/mybharat/v1`). */
export const BLOG_WP_API_BASE_URL = resolveBlogWpApiBaseUrl();

/**
 * Success Stories featured-placement API (`…/api/success-stories/v1/*`).
 * Prefers `NEXT_PUBLIC_FEATURED_API_BASE_URL`, else derives `/api` from
 * `NEXT_PUBLIC_ARTICLE_API_BASE_URL` (host or `/api`/`/api/v1`), else
 * `NEXT_PUBLIC_API_BASE_URL`.
 */
function resolveFeaturedApiBaseUrl(): string {
  const explicit = trimTrailingSlash(
    (process.env.NEXT_PUBLIC_FEATURED_API_BASE_URL ?? '').trim(),
  );
  if (explicit) return explicit;

  const articleRaw = trimTrailingSlash(
    (process.env.NEXT_PUBLIC_ARTICLE_API_BASE_URL ?? '').trim(),
  );
  if (articleRaw) {
    if (/\/api\/v1$/i.test(articleRaw)) {
      return articleRaw.replace(/\/v1$/i, '');
    }
    if (/\/api$/i.test(articleRaw)) return articleRaw;
    return `${articleRaw}/api`;
  }

  return trimTrailingSlash(process.env.NEXT_PUBLIC_API_BASE_URL ?? '');
}

export const FEATURED_API_BASE_URL = resolveFeaturedApiBaseUrl();

/**
 * Articles API origin from `NEXT_PUBLIC_ARTICLE_API_BASE_URL`.
 * Accepts either the host (`https://api-beta.mybharats.in`) or a full
 * `/api/v1` base; host-only values get `/api/v1` appended.
 */
function resolveArticleApiBaseUrl(): string {
  const raw = trimTrailingSlash(
    (process.env.NEXT_PUBLIC_ARTICLE_API_BASE_URL ?? '').trim(),
  );
  if (!raw) return '';
  if (/\/api\/v1$/i.test(raw)) return raw;
  return `${raw}/api/v1`;
}

export const ARTICLE_API_BASE_URL = resolveArticleApiBaseUrl();

/** Platform origin for auth redirects and external nav links (no trailing slash). */
export const baseUrl = PLATFORM_BASE_URL;

/**
 * Main MY Bharat site homepage for header/footer logo links.
 * Always from `NEXT_PUBLIC_BASE_URL` — set per environment (local / beta / prod).
 */
export const PLATFORM_HOME_URL = PLATFORM_BASE_URL || '/';

/**
 * Platform route URL — `${NEXT_PUBLIC_BASE_URL}/path`.
 * Falls back to path-only when base URL is unset.
 */
export function buildPlatformUrl(path = ''): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return PLATFORM_BASE_URL
    ? `${PLATFORM_BASE_URL}${normalizedPath}`
    : normalizedPath;
}

/** Platform CDN for header/footer logos and shared MY Bharat assets. */
export const CDN_BASE_URL = COMMON_CDN_BASE_URL;

/** @deprecated Prefer `COMMON_CDN_BASE_URL` or `CDN_BASE_URL`. */
export const cdnUrl = CDN_BASE_URL;

/**
 * Yuva platform API host for tasks such as file presigned URLs.
 * Do not confuse with `PLATFORM_BASE_URL` (auth redirects / local Next origin).
 */
export const YUVA_API_BASE_URL = trimTrailingSlash(
  process.env.NEXT_PUBLIC_YUVA_BASE_URL ?? '',
);

/** @deprecated Misnamed — historically pointed at podcast API. Prefer `YUVA_API_BASE_URL`. */
export const yuvaBaseUrl = PODCAST_API_BASE_URL;

/** Join CDN host + asset path (path may already be percent-encoded). */
export function buildCdnAssetUrl(path: string): string {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  const normalized = path.startsWith('/') ? path : `/${path}`;
  if (normalized.startsWith('/mybharat/')) {
    const rootOrigin = CDN_BASE_URL.replace(/(\/mybharat\/.*)$/, '');
    return `${rootOrigin}${normalized}`;
  }
  return `${CDN_BASE_URL}${normalized}`;
}

export const YOUTH_PUBLIC_PROFILE_URL = trimTrailingSlash(
  process.env.NEXT_PUBLIC_YOUTH_PUBLIC_PROFILE_URL ?? PLATFORM_BASE_URL,
);

export function buildAppApiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return APP_API_BASE_URL
    ? `${APP_API_BASE_URL}${normalizedPath}`
    : normalizedPath;
}

export const YOUTH_PROFILE_API_PATH = '/public-profile/v1/getYouthProfile';
export const YOUTH_PROFILE_API_URL = buildAppApiUrl(YOUTH_PROFILE_API_PATH);

/** Official Digital India portal (footer “Powered by” logo link). */
export const DIGITAL_INDIA_URL = trimTrailingSlash(
  process.env.NEXT_PUBLIC_DIGITAL_INDIA_URL ?? 'https://www.digitalindia.gov.in',
);


/** App mount path from server / `next.config` `basePath` (default `/success-stories`). */
export const appBasePath = trimTrailingSlash(
  process.env.NEXT_PUBLIC_BASE_PATH ?? '/success-stories',
);

/**
 * Success Stories landing path for Next.js `Link` / `router`.
 * Next prefixes `basePath` automatically → `/success-stories`.
 * Use for in-module “back to landing” links (breadcrumb, not-found, etc.).
 * Do NOT use for header/footer logos — those go to the main MY Bharat site homepage.
 */
export const SUCCESS_STORIES_HOME_HREF = '/';

/**
 * Landing URL for `window.location` / plain `<a>` (includes basePath).
 * Example: `/success-stories`
 */
export function successStoriesHomeUrl(): string {
  return appBasePath || '/';
}

/**
 * Prefix a root-relative public path with `basePath`.
 * Use for CSS `url()`, inline `backgroundImage`, plain `<img src>`, and `AppImage`
 * (unoptimized `next/image` does not apply basePath by itself).
 */
export function withAppBasePath(path: string): string {
  if (!path) return '';
  if (
    path.startsWith('http://') ||
    path.startsWith('https://') ||
    path.startsWith('data:') ||
    path.startsWith('blob:')
  ) {
    return path;
  }
  const normalized = path.startsWith('/') ? path : `/${path}`;
  if (!appBasePath) return normalized;
  if (
    normalized === appBasePath ||
    normalized.startsWith(`${appBasePath}/`)
  ) {
    return normalized;
  }
  return `${appBasePath}${normalized}`;
}

/** CSS `url('...')` value with basePath applied. */
export function publicAssetCssUrl(path: string): string {
  return `url('${withAppBasePath(path)}')`;
}

/** Session key for one-shot success message after post/update blog on the list page. */
export const BLOGS_LIST_FLASH_KEY = "blogs-list-flash";

/** `Blog` JSON for detail page; set in `BlogCard` before navigation. */
export const BLOG_DETAIL_SESSION_DATA_KEY = "blog_detail_data";

/** After returning from detail → list: scroll to this card (`readFocusBlogId` + `#blog-{id}`). */
export const BLOG_LIST_FOCUS_BLOG_ID_KEY = "blog_list_focus_blog_id";

/** After returning from article detail → landing: scroll to card (`#article-{token}`). */
export const ARTICLE_LIST_FOCUS_ARTICLE_ID_KEY = "article_list_focus_article_id";

/** Default author avatars on CDN (`NEXT_PUBLIC_CDN_BASE_URL` + path). */
export const DEFAULT_AUTHOR_AVATAR_FEMALE_PATH =
  "/mybharat/assets/img/yuva_landing/img_default_female.svg";
export const DEFAULT_AUTHOR_AVATAR_MALE_PATH =
  "/mybharat/assets/img/yuva_landing/img_default_male.svg";

/** Browser tab favicon (CDN path). */
export const MY_BHARAT_FAVICON_PATH =
  "/mybharat/assets/img/yuva_landing/mybharat_favicon.png";

/** Footer "Submit Your Idea" link + CDN idea-box widget. Set false to hide/disable. */
export const IDEA_SUBMISSION_ENABLED = true;
