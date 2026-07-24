/**
 * Config for the Success Stories articles microservice (`/api/v1/articles*`).
 * Uses `NEXT_PUBLIC_ARTICLE_API_BASE_URL` (featured shares the same host + `/api`).
 */
import { ARTICLE_API_BASE_URL } from '@/constants/constants';

export const ARTICLES_API_BASE =
  ARTICLE_API_BASE_URL || 'https://api-beta.mybharats.in/api/v1';

/** Portal tenant for articles requests (`x-tenant-id`). */
export const ARTICLES_TENANT_ID = (
  process.env.NEXT_PUBLIC_TENANT_ID ?? 'MYB00001'
).trim();

export const ARTICLES_DEFAULT_PAGE_SIZE = 20;
export const ARTICLES_MAX_PAGE_SIZE = 100;

export function isArticlesApiConfigured(): boolean {
  return Boolean(ARTICLES_API_BASE);
}

/** Join articles API base with a path (e.g. `/articles`). */
export function buildArticlesUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${ARTICLES_API_BASE}${normalized}`;
}

/** Clamp list page size to API limits. */
export function clampArticlesPageSize(offset?: number): number {
  const raw =
    offset === undefined || !Number.isFinite(offset)
      ? ARTICLES_DEFAULT_PAGE_SIZE
      : Math.floor(offset);
  return Math.max(1, Math.min(ARTICLES_MAX_PAGE_SIZE, raw));
}
