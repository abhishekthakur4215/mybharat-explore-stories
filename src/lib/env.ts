/**
 * Central environment variable resolution.
 * All service URLs come from `.env` — no hardcoded hosts in application code.
 * See `.env.example`.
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
  REELS_API_BASE_URL: 'NEXT_PUBLIC_REELS_API_BASE_URL',
  BASE_URL: 'NEXT_PUBLIC_BASE_URL',
  API_BASE_URL: 'NEXT_PUBLIC_API_BASE_URL',
  FEATURED_API_BASE_URL: 'NEXT_PUBLIC_FEATURED_API_BASE_URL',
  DIGITAL_INDIA_URL: 'NEXT_PUBLIC_DIGITAL_INDIA_URL',
  BASE_PATH: 'NEXT_PUBLIC_BASE_PATH',
  /** Legacy alias — prefer NEXT_PUBLIC_WP_BLOG_API_BASE_URL. */
  WP_API_BASE_URL: 'NEXT_PUBLIC_WP_API_BASE_URL',
  /** Legacy alias — prefer NEXT_PUBLIC_WP_BLOG_API_BASE_URL. */
  WORDPRESS_BASE_URL: 'NEXT_PUBLIC_WORDPRESS_BASE_URL',
} as const;

/** Keys required in `.env.example`. */
export const DOCUMENTED_ENV_KEYS = [
  ENV_KEYS.YUVA_BASE_URL,
  ENV_KEYS.ELK_API_BASE_URL,
  ENV_KEYS.CDN_BASE_URL,
  ENV_KEYS.ARTICLE_API_BASE_URL,
  ENV_KEYS.PODCAST_API_BASE_URL,
  ENV_KEYS.WP_BLOG_API_BASE_URL,
  ENV_KEYS.TENANT_ID,
  ENV_KEYS.ADMIN_USER_IDS,
  ENV_KEYS.REELS_API_BASE_URL,
  ENV_KEYS.FEATURED_API_BASE_URL,
] as const;

const WP_JSON_MYBHARAT_V1 = '/wp-json/mybharat/v1';

export const BLOG_WP_API_ENV_HINT = `Set ${ENV_KEYS.WP_BLOG_API_BASE_URL} in .env`;

/** Youth public profile path on the Yuva host. */
export const YOUTH_PUBLIC_PROFILE_PATH = '/ypp/youth-public-profile';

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

export function resolveYuvaBaseUrl(): string {
  return trimTrailingSlash(process.env.NEXT_PUBLIC_YUVA_BASE_URL ?? '');
}

export function resolveCdnBaseUrl(): string {
  return trimTrailingSlash(process.env.NEXT_PUBLIC_CDN_BASE_URL ?? '');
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

/** Youth public profile link for header nav. */
export function resolveYouthPublicProfileUrl(): string {
  const yuva = resolveYuvaBaseUrl();
  if (!yuva) return YOUTH_PUBLIC_PROFILE_PATH;
  return `${yuva}${YOUTH_PUBLIC_PROFILE_PATH}`;
}

export function resolvePodcastApiBaseUrl(): string {
  return trimTrailingSlash(process.env.NEXT_PUBLIC_PODCAST_API_BASE_URL ?? '');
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
  if (raw) {
    if (/\/api\/v1$/i.test(raw)) return raw;
    return `${raw}/api/v1`;
  }

  const app = resolveAppApiBaseUrl();
  if (!app) return '';
  return `${app}/v1`;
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

/** Reels API base including the Fastify route prefix (`https://<host>/api/stories/v1`). */
export function resolveReelsApiBaseUrl(): string {
  return trimTrailingSlash(process.env.NEXT_PUBLIC_REELS_API_BASE_URL ?? '');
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
  process.env.NEXT_PUBLIC_TENANT_ID ?? ''
).trim();
