/**
 * ELK / search-api configuration (blogs platform parity).
 * Public read — no auth token required.
 */

function trimTrailingSlash(value: string): string {
  return value.replace(/\/$/, "");
}

export const SEARCH_API_BASE_URL = trimTrailingSlash(
  process.env.SEARCH_API_BASE_URL ??
    process.env.NEXT_PUBLIC_ELK_SEARCH_API_BASE_URL ??
    process.env.NEXT_PUBLIC_ELK_API_BASE_URL ??
    process.env.NEXT_PUBLIC_SEARCH_API_BASE_URL ??
    "https://search-api-beta.mybharats.in",
);

export const BLOG_PUBLISHED_ELK_STATUS = 1;

export function isSearchApiConfigured(): boolean {
  return Boolean(SEARCH_API_BASE_URL?.trim());
}

export function buildSearchApiUrl(path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${SEARCH_API_BASE_URL}${normalized}`;
}
