/**
 * Client for Success Stories articles API.
 * All calls require portal JWT (cookie `token`) + `x-tenant-id`.
 */
import {
  ARTICLES_TENANT_ID,
  buildArticlesUrl,
  clampArticlesPageSize,
} from '@/lib/api/articles-config';
import { authHeadersFromToken, readAuthToken, readDevOnlyEnvToken } from '@/lib/auth-token';
import { fetchWithTimeout } from '@/lib/fetch-with-timeout';
import { mapArticleItemToDetailContent } from '@/lib/mappers/article-to-detail';
import type {
  ArticleApiItem,
  ArticlesApiError,
  ArticlesListMeta,
  ArticlesListResponse,
  CreateArticlePayload,
  ListArticlesParams,
} from '@/types/articles';
import type { DetailPageContent } from '@/types/detail';

function toArticlesApiError(
  message: string,
  status: number,
  errorCode?: string,
  errors?: Record<string, unknown>,
): ArticlesApiError {
  return Object.assign(new Error(message), {
    status,
    error_code: errorCode,
    errors,
  });
}

function readArticlesToken(explicit?: string): string {
  return readAuthToken(explicit, readDevOnlyEnvToken('FEATURED_API_TOKEN'));
}

function articlesAuthHeaders(token: string): Record<string, string> {
  return {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    'x-tenant-id': ARTICLES_TENANT_ID,
    ...authHeadersFromToken(token),
  };
}

/** Omit empty-string filters; always keep page + offset. */
function compactListBody(
  params: ListArticlesParams,
): Record<string, unknown> {
  const page = Math.max(1, Math.floor(params.page ?? 1));
  const offset = clampArticlesPageSize(params.offset);
  const body: Record<string, unknown> = { page, offset };

  const optional: Array<[string, unknown]> = [
    ['article_status', params.article_status],
    ['article_title', params.article_title],
    ['category_name', params.category_name],
    ['author_name', params.author_name],
    ['author_country', params.author_country],
    ['author_user_mbp_id', params.author_user_mbp_id],
  ];

  for (const [key, value] of optional) {
    if (value === undefined || value === null) continue;
    if (typeof value === 'string' && value.trim() === '') continue;
    body[key] = typeof value === 'string' ? value.trim() : value;
  }

  return body;
}

function extractMessage(payload: unknown, fallback: string): string {
  if (!payload || typeof payload !== 'object') return fallback;
  const record = payload as Record<string, unknown>;
  if (typeof record.message === 'string' && record.message.trim()) {
    return record.message.trim();
  }
  if (typeof record.error === 'string' && record.error.trim()) {
    return record.error.trim();
  }
  return fallback;
}

const ARTICLES_DEFAULT_META_LIMIT = 20;

function normalizeListResponse(json: unknown): ArticlesListResponse {
  if (!json || typeof json !== 'object') {
    return {
      data: [],
      meta: {
        page: 1,
        limit: ARTICLES_DEFAULT_META_LIMIT,
        total: 0,
        totalPages: 0,
      },
    };
  }

  const root = json as Record<string, unknown>;
  // Support both `{ data, meta }` and `{ success, data: { data, meta } }` envelopes.
  const payload =
    root.data &&
    typeof root.data === 'object' &&
    !Array.isArray(root.data) &&
    Array.isArray((root.data as { data?: unknown }).data)
      ? (root.data as Record<string, unknown>)
      : root;

  const items = Array.isArray(payload.data)
    ? (payload.data as ArticleApiItem[])
    : Array.isArray(root.data)
      ? (root.data as ArticleApiItem[])
      : [];

  const metaRaw =
    (payload.meta as ArticlesListMeta | undefined) ??
    (root.meta as ArticlesListMeta | undefined);

  const meta: ArticlesListMeta = {
    page: Number(metaRaw?.page) || 1,
    limit: Number(metaRaw?.limit) || clampArticlesPageSize(),
    total: Number(metaRaw?.total) || items.length,
    totalPages: Number(metaRaw?.totalPages) || 1,
  };

  return { data: items, meta };
}

type ArticlesFetchInit = {
  method: 'GET' | 'POST';
  path: string;
  body?: unknown;
  token?: string;
};

async function articlesRequest<T>(init: ArticlesFetchInit): Promise<T> {
  const token = readArticlesToken(init.token);
  if (!token) {
    throw toArticlesApiError(
      'Articles auth token is missing. Please sign in again so cookie `token` is available.',
      401,
    );
  }

  const response = await fetchWithTimeout(buildArticlesUrl(init.path), {
    method: init.method,
    headers: articlesAuthHeaders(token),
    cache: 'no-store',
    ...(init.body !== undefined
      ? { body: JSON.stringify(init.body) }
      : {}),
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
    throw toArticlesApiError(
      extractMessage(json, `Articles request failed (${response.status})`),
      response.status,
      typeof record?.error_code === 'string' ? record.error_code : undefined,
      record?.errors && typeof record.errors === 'object'
        ? (record.errors as Record<string, unknown>)
        : undefined,
    );
  }

  return json as T;
}

/** POST /articles/post-article */
export async function createArticle(
  payload: CreateArticlePayload,
  options?: { token?: string },
): Promise<ArticleApiItem | CreateArticlePayload | unknown> {
  const json = await articlesRequest<unknown>({
    method: 'POST',
    path: '/articles/post-article',
    body: payload,
    token: options?.token,
  });

  if (json && typeof json === 'object' && 'data' in json) {
    return (json as { data: unknown }).data;
  }
  return json;
}

/** POST /articles — paginated list with optional filters. */
export async function listArticles(
  params: ListArticlesParams = {},
  options?: { token?: string },
): Promise<ArticlesListResponse> {
  const json = await articlesRequest<unknown>({
    method: 'POST',
    path: '/articles',
    body: compactListBody(params),
    token: options?.token,
  });
  return normalizeListResponse(json);
}

/**
 * GET /articles/:id — fetch a single article by UUID or numeric article_id.
 */
export async function getArticle(
  id: string | number,
  options?: { token?: string },
): Promise<ArticleApiItem> {
  const cleanId = String(id).split('?')[0]?.split('#')[0]?.trim() ?? '';
  if (!cleanId || cleanId === 'undefined' || cleanId === 'null') {
    throw toArticlesApiError('Article id is missing or invalid.', 400);
  }

  const json = await articlesRequest<unknown>({
    method: 'GET',
    path: `/articles/${encodeURIComponent(cleanId)}`,
    token: options?.token,
  });

  if (json && typeof json === 'object' && 'data' in json) {
    const data = (json as { data: ArticleApiItem }).data;
    const numericId = Number(cleanId);
    return {
      ...data,
      article_id:
        data.article_id ??
        (Number.isFinite(numericId) && numericId > 0
          ? Math.trunc(numericId)
          : undefined),
    };
  }
  return json as ArticleApiItem;
}

/**
 * Load published article detail for the public `/articles/[id]` page.
 * Accepts UUID or numeric `article_id` from the featured placement.
 */
export async function getArticleDetailContent(
  id: string,
  options?: { token?: string },
): Promise<DetailPageContent | null> {
  const trimmed = id.split('?')[0]?.split('#')[0]?.trim() ?? '';
  if (!trimmed || trimmed === 'undefined' || trimmed === 'null') {
    return null;
  }

  try {
    const article = await getArticle(trimmed, options);
    return mapArticleItemToDetailContent({
      ...article,
      article_id:
        article.article_id ??
        (Number.isFinite(Number(trimmed)) && Number(trimmed) > 0
          ? Math.trunc(Number(trimmed))
          : undefined),
    });
  } catch (error) {
    console.error(`[articles] Failed to load detail for id=${trimmed}:`, error);
    return null;
  }
}
