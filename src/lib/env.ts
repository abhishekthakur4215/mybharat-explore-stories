/**
 * Central environment variable resolution.
 * Matches the project's `.env` file (see `.env.example`).
 */

export const ENV_KEYS = {
  YUVA_BASE_URL: 'NEXT_PUBLIC_YUVA_BASE_URL',
  ELK_API_BASE_URL: 'NEXT_PUBLIC_ELK_API_BASE_URL',
  CDN_BASE_URL: 'NEXT_PUBLIC_CDN_BASE_URL',
  ARTICLE_API_BASE_URL: 'NEXT_PUBLIC_ARTICLE_API_BASE_URL',
  PODCAST_API_BASE_URL: 'NEXT_PUBLIC_PODCAST_API_BASE_URL',
  WP_BLOG_API_BASE_URL: 'NEXT_PUBLIC_WP_BLOG_API_BASE_URL',
  TENANT_ID: 'NEXT_PUBLIC_TENANT_ID',
  ADMIN_USER_IDS: 'NEXT_PUBLIC_ADMIN_USER_IDS',
  BASE_URL: 'NEXT_PUBLIC_BASE_URL',
  API_BASE_URL: 'NEXT_PUBLIC_API_BASE_URL',
  /** Legacy alias — prefer NEXT_PUBLIC_WP_BLOG_API_BASE_URL. */
  WP_API_BASE_URL: 'NEXT_PUBLIC_WP_API_BASE_URL',
  /** Legacy alias — prefer NEXT_PUBLIC_WP_BLOG_API_BASE_URL. */
  WORDPRESS_BASE_URL: 'NEXT_PUBLIC_WORDPRESS_BASE_URL',
} as const;

/** Server-only keys listed in `.env.example`. */
export const SERVER_ENV_KEYS = {
  BLOG_MODERATION_PAGE_SIZE: 'BLOG_MODERATION_PAGE_SIZE',
  BLOG_MODERATION_MAX_PAGES: 'BLOG_MODERATION_MAX_PAGES',
  BLOG_MODERATION_REVALIDATE_SECONDS: 'BLOG_MODERATION_REVALIDATE_SECONDS',
  MODERATION_FEATURED_LIMIT: 'MODERATION_FEATURED_LIMIT',
  MODERATION_REVALIDATE_SECONDS: 'MODERATION_REVALIDATE_SECONDS',
} as const;

export const DOCUMENTED_ENV_KEYS = [
  ...Object.values(ENV_KEYS),
  ...Object.values(SERVER_ENV_KEYS),
] as const;

const WP_JSON_MYBHARAT_V1 = '/wp-json/mybharat/v1';

export const BLOG_WP_API_ENV_HINT = `Set ${ENV_KEYS.WP_BLOG_API_BASE_URL} in .env`;

function trimTrailingSlash(value: string): string {
  return value.replace(/\/$/, '');
}

function firstNonEmpty(...values: Array<string | undefined>): string {
  for (const value of values) {
    const trimmed = value?.trim();
    if (trimmed) return trimmed;
  }
  return '';
}

function deriveBlogWpApiFromHost(hostRaw: string): string {
  const host = hostRaw.trim().replace(/\/$/, '');
  if (!host) return '';
  return host.endsWith(WP_JSON_MYBHARAT_V1)
    ? host
    : `${host}${WP_JSON_MYBHARAT_V1}`;
}

/** WordPress Voices blog moderation API base (`…/wp-json/mybharat/v1`). */
export function resolveBlogWpApiBase(): string {
  return firstNonEmpty(
    process.env.WP_API_BASE_URL,
    process.env.NEXT_PUBLIC_WP_API_BASE_URL,
    deriveBlogWpApiFromHost(process.env.NEXT_PUBLIC_WP_BLOG_API_BASE_URL ?? ''),
    deriveBlogWpApiFromHost(process.env.NEXT_PUBLIC_WORDPRESS_BASE_URL ?? ''),
  ).replace(/\/$/, '');
}

/** Platform origin for auth redirects — falls back to Yuva host. */
export function resolvePlatformBaseUrl(): string {
  return trimTrailingSlash(
    firstNonEmpty(
      process.env.NEXT_PUBLIC_BASE_URL,
      process.env.NEXT_PUBLIC_YUVA_BASE_URL,
    ),
  );
}

/** Default Yuva host for header Youth link when env points at localhost. */
export const DEFAULT_YUVA_ORIGIN = 'https://yuva-beta.mybharats.in';

/** Youth public profile path on the Yuva host. */
export const YOUTH_PUBLIC_PROFILE_PATH = '/ypp/youth-public-profile';

/** Canonical Youth nav link (header). */
export const DEFAULT_YOUTH_PUBLIC_PROFILE_URL = `${DEFAULT_YUVA_ORIGIN}${YOUTH_PUBLIC_PROFILE_PATH}`;

function isLocalYuvaHost(url: string): boolean {
  if (!url) return true;
  try {
    const host = new URL(url).hostname;
    return host === 'localhost' || host === '127.0.0.1';
  } catch {
    return true;
  }
}

/**
 * Youth public profile link for header nav.
 * Uses yuva-beta when NEXT_PUBLIC_YUVA_BASE_URL is localhost (local dev).
 */
export function resolveYouthPublicProfileUrl(): string {
  const yuva = trimTrailingSlash(
    process.env.NEXT_PUBLIC_YUVA_BASE_URL ?? '',
  );
  const origin =
    yuva && !isLocalYuvaHost(yuva) ? yuva : DEFAULT_YUVA_ORIGIN;
  return `${origin}${YOUTH_PUBLIC_PROFILE_PATH}`;
}

/**
 * Youth profile / auth API origin (`…/api`).
 * Derived from NEXT_PUBLIC_API_BASE_URL or NEXT_PUBLIC_ARTICLE_API_BASE_URL.
 */
export function resolveAppApiBaseUrl(): string {
  const explicit = trimTrailingSlash(process.env.NEXT_PUBLIC_API_BASE_URL ?? '');
  if (explicit) return explicit;

  const article = trimTrailingSlash(
    process.env.NEXT_PUBLIC_ARTICLE_API_BASE_URL ?? '',
  );
  if (!article) return '';
  if (/\/api$/i.test(article)) return article;
  if (/\/api\/v1$/i.test(article)) return article.replace(/\/v1$/i, '');
  return `${article}/api`;
}

/** Articles microservice base (`…/api/v1`). */
export function resolveArticleApiBaseUrl(): string {
  const raw = trimTrailingSlash(
    process.env.NEXT_PUBLIC_ARTICLE_API_BASE_URL ?? '',
  );
  if (!raw) return '';
  if (/\/api\/v1$/i.test(raw)) return raw;
  return `${raw}/api/v1`;
}

/** Featured placement API base (`…/api`). */
export function resolveFeaturedApiBaseUrl(): string {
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

  return resolveAppApiBaseUrl();
}

/** ELK / search-api base URL. */
export function resolveSearchApiBaseUrl(): string {
  if (process.env.NODE_ENV === 'test') {
    return trimTrailingSlash(
      firstNonEmpty(
        process.env.SEARCH_API_BASE_URL,
        process.env.NEXT_PUBLIC_ELK_API_BASE_URL,
      ) || 'https://search-api.test',
    );
  }
  return trimTrailingSlash(process.env.NEXT_PUBLIC_ELK_API_BASE_URL ?? '');
}

export const TENANT_ID = (
  process.env.NEXT_PUBLIC_TENANT_ID ?? 'MYB0001'
).trim();
