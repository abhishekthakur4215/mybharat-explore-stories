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

/** Moderation WordPress API origin. */
export const BLOG_WP_API_BASE_URL = trimTrailingSlash(
  process.env.NEXT_PUBLIC_WP_API_BASE_URL ?? '',
);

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

export const BETA_PLATFORM_HOME = 'https://yuva-beta.mybharats.in';
export const PROD_PLATFORM_HOME = 'https://mybharat.gov.in';

/** True when the URL points at a local dev host (or is empty / invalid). */
export function isLocalhostUrl(url: string): boolean {
  if (!url) return true;
  try {
    const host = new URL(url).hostname;
    return host === 'localhost' || host === '127.0.0.1';
  } catch {
    return true;
  }
}

/**
 * MY Bharat platform homepage for header/footer logo links.
 * Hostname wins over env so beta/prod are correct even when
 * `NEXT_PUBLIC_BASE_URL` was baked in as `http://localhost:3000`.
 */
export function getPlatformHomeUrl(hostname = ''): string {
  const host = hostname.toLowerCase();

  if (host === 'mybharat.gov.in' || host.endsWith('.mybharat.gov.in')) {
    return PROD_PLATFORM_HOME;
  }
  if (
    host.includes('yuva-beta') ||
    host.includes('beta.mybharats') ||
    host.endsWith('.mybharats.in')
  ) {
    return BETA_PLATFORM_HOME;
  }

  // Local dev — keep logo on the same machine (env or browser origin).
  if (host === 'localhost' || host === '127.0.0.1') {
    if (PLATFORM_BASE_URL && isLocalhostUrl(PLATFORM_BASE_URL)) {
      return PLATFORM_BASE_URL;
    }
    if (typeof window !== 'undefined') {
      return window.location.origin;
    }
    return 'http://localhost:3000';
  }

  if (PLATFORM_BASE_URL && !isLocalhostUrl(PLATFORM_BASE_URL)) {
    return PLATFORM_BASE_URL;
  }

  return BETA_PLATFORM_HOME;
}

/** SSR / build-time default; client Header/Footer refine via `usePlatformHomeUrl`. */
export const PLATFORM_HOME_URL = getPlatformHomeUrl();

/**
 * Platform origin for nav / auth links.
 * Ignores baked-in localhost `NEXT_PUBLIC_BASE_URL` so beta/prod stay correct.
 * Prefer passing `usePlatformHomeUrl()` from client Header/Footer as `platformOrigin`.
 */
export function getPlatformOrigin(platformOrigin?: string): string {
  const override = trimTrailingSlash(platformOrigin ?? '');
  if (override) return override;

  if (PLATFORM_BASE_URL && !isLocalhostUrl(PLATFORM_BASE_URL)) {
    return PLATFORM_BASE_URL;
  }

  return getPlatformHomeUrl();
}

/**
 * Platform route URL — `${platformOrigin}/path`.
 * Uses real platform host when env is missing or localhost (common beta Docker mistake).
 */
export function buildPlatformUrl(path = '', platformOrigin?: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const origin = getPlatformOrigin(platformOrigin);
  return origin ? `${origin}${normalizedPath}` : normalizedPath;
}

/** Platform CDN for header/footer logos and shared MY Bharat assets. */
export const CDN_BASE_URL = COMMON_CDN_BASE_URL;

/** @deprecated Prefer `COMMON_CDN_BASE_URL` or `CDN_BASE_URL`. */
export const cdnUrl = CDN_BASE_URL;

export const yuvaBaseUrl = PODCAST_API_BASE_URL;

/** Join CDN host + asset path (path may already be percent-encoded). */
export function buildCdnAssetUrl(path: string): string {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  const normalized = path.startsWith('/') ? path : `/${path}`;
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

/** Default author avatars on CDN (`NEXT_PUBLIC_CDN_BASE_URL` + path). */
export const DEFAULT_AUTHOR_AVATAR_FEMALE_PATH =
  "/mybharat/assets/img/yuva_landing/img_default_female.svg";
export const DEFAULT_AUTHOR_AVATAR_MALE_PATH =
  "/mybharat/assets/img/yuva_landing/img_default_male.svg";

/** Browser tab favicon (CDN path). */
export const MY_BHARAT_FAVICON_PATH =
  "/mybharat/assets/img/yuva_landing/mybharat_favicon.png";
