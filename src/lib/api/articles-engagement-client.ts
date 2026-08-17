/**
 * Client-only articles engagement — calls articles API directly from the browser.
 * Do not use from server components or API routes.
 */
import { ARTICLE_API_BASE_URL } from '@/constants/constants';
import { authHeadersFromToken, readAuthToken } from '@/lib/auth-token';
import type {
  ArticleEngagement,
  ArticleLikeMutation,
  ArticlesApiError,
  ArticleViewRecord,
} from '@/types/articles';

const ARTICLES_API_BASE =
  ARTICLE_API_BASE_URL || 'https://api-beta.mybharats.in/api/v1';

const ARTICLES_TENANT_ID = (
  process.env.NEXT_PUBLIC_TENANT_ID ?? 'MYB00001'
).trim();

function buildArticlesUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${ARTICLES_API_BASE}${normalized}`;
}

function toClientError(
  message: string,
  status: number,
  errorCode?: string,
): ArticlesApiError {
  return Object.assign(new Error(message), {
    status,
    error_code: errorCode,
  });
}

function cleanArticleId(id: string | number): number {
  const cleanId = String(id).split('?')[0]?.split('#')[0]?.trim() ?? '';
  const articleId = Number(cleanId);
  if (!Number.isFinite(articleId) || articleId < 1) {
    throw toClientError('Article id is missing or invalid.', 400);
  }
  return Math.trunc(articleId);
}

function unwrapData<T>(json: unknown): T {
  if (json && typeof json === 'object' && 'data' in json) {
    return (json as { data: T }).data;
  }
  return json as T;
}

function normalizeEngagement(raw: unknown, fallbackId: string): ArticleEngagement {
  const data =
    raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const numericFallback = Number(fallbackId);
  return {
    article_id:
      typeof data.article_id === 'number' && Number.isFinite(data.article_id)
        ? Math.trunc(data.article_id)
        : Number.isFinite(numericFallback) && numericFallback > 0
          ? Math.trunc(numericFallback)
          : 0,
    view_count: Math.max(0, Math.floor(Number(data.view_count) || 0)),
    like_count: Math.max(0, Math.floor(Number(data.like_count) || 0)),
    liked_by_me: Boolean(data.liked_by_me),
  };
}

function normalizeLikeMutation(raw: unknown, fallbackId: number): ArticleLikeMutation {
  const data =
    raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const result: ArticleLikeMutation = {
    article_id:
      typeof data.article_id === 'number' && Number.isFinite(data.article_id)
        ? Math.trunc(data.article_id)
        : fallbackId,
    like_count: Math.max(0, Math.floor(Number(data.like_count) || 0)),
    liked_by_me: Boolean(data.liked_by_me),
  };
  if (typeof data.user_id === 'number' && Number.isFinite(data.user_id)) {
    result.user_id = Math.trunc(data.user_id);
  }
  if (typeof data.created_at === 'string' && data.created_at.trim()) {
    result.created_at = data.created_at.trim();
  }
  if (typeof data.view_count === 'number' && Number.isFinite(data.view_count)) {
    result.view_count = Math.max(0, Math.trunc(data.view_count));
  }
  return result;
}

async function articlesEngagementFetch<T>(
  path: string,
  body: { article_id: number },
  options?: { authOptional?: boolean },
): Promise<T> {
  const token = readAuthToken();
  if (!token && !options?.authOptional) {
    throw toClientError(
      'Articles auth token is missing. Please sign in again.',
      401,
    );
  }

  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    'x-tenant-id': ARTICLES_TENANT_ID,
  };
  if (token) {
    Object.assign(headers, authHeadersFromToken(token));
  }

  const response = await fetch(buildArticlesUrl(path), {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    cache: 'no-store',
  });

  let json: unknown = null;
  try {
    json = await response.json();
  } catch {
    json = null;
  }

  if (!response.ok) {
    const record =
      json && typeof json === 'object'
        ? (json as Record<string, unknown>)
        : null;
    throw toClientError(
      typeof record?.message === 'string'
        ? record.message
        : `Engagement request failed (${response.status})`,
      response.status,
      typeof record?.error_code === 'string' ? record.error_code : undefined,
    );
  }

  return json as T;
}

export async function likeArticleBrowser(
  id: string | number,
): Promise<ArticleLikeMutation> {
  const articleId = cleanArticleId(id);
  const json = await articlesEngagementFetch<unknown>(
    '/articles/like-article',
    { article_id: articleId },
  );
  return normalizeLikeMutation(unwrapData(json), articleId);
}

export async function unlikeArticleBrowser(
  id: string | number,
): Promise<ArticleLikeMutation> {
  const articleId = cleanArticleId(id);
  const json = await articlesEngagementFetch<unknown>(
    '/articles/unlike-article',
    { article_id: articleId },
  );
  return normalizeLikeMutation(unwrapData(json), articleId);
}

export async function recordArticleViewBrowser(
  id: string | number,
): Promise<ArticleViewRecord> {
  const articleId = cleanArticleId(id);
  const json = await articlesEngagementFetch<unknown>(
    '/articles/record-article-view',
    { article_id: articleId },
    { authOptional: true },
  );
  const data = unwrapData<Record<string, unknown>>(json);
  return {
    article_id:
      typeof data.article_id === 'number' && Number.isFinite(data.article_id)
        ? Math.trunc(data.article_id)
        : articleId,
    view_id:
      typeof data.view_id === 'number' && Number.isFinite(data.view_id)
        ? Math.trunc(data.view_id)
        : 0,
    user_id:
      typeof data.user_id === 'number' && Number.isFinite(data.user_id)
        ? Math.trunc(data.user_id)
        : 0,
    viewed_at:
      typeof data.viewed_at === 'string' && data.viewed_at.trim()
        ? data.viewed_at.trim()
        : new Date().toISOString(),
    view_count: Math.max(0, Math.floor(Number(data.view_count) || 0)),
  };
}

export async function getArticleEngagementBrowser(
  id: string | number,
): Promise<ArticleEngagement> {
  const articleId = cleanArticleId(id);
  const json = await articlesEngagementFetch<unknown>(
    '/articles/fetch-article-engagement',
    { article_id: articleId },
    { authOptional: true },
  );
  return normalizeEngagement(unwrapData(json), String(articleId));
}
