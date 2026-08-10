/**
 * Client for Success Stories articles API.
 * All calls require portal JWT (cookie `token`) + `x-tenant-id`
 * (engagement GET / view POST allow missing Bearer — x-tenant-id only).
 */
import {
  ARTICLES_TENANT_ID,
  buildArticlesUrl,
  clampArticlesPageSize,
  isArticlesApiConfigured,
} from "@/lib/api/articles-config";
import {
  authHeadersFromToken,
  readAuthToken,
  readDevOnlyEnvToken,
} from "@/lib/auth-token";
import { fetchWithTimeout } from "@/lib/fetch-with-timeout";
import {
  EMPTY_MODERATION_KPI,
  normalizeModerationKpiEnvelope,
} from "@/lib/moderation/kpi-normalize";
import { mapArticleItemToDetailContent } from "@/lib/mappers/article-to-detail";
import type {
  ArticleApiItem,
  ArticleEngagement,
  ArticlesApiError,
  ArticlesListMeta,
  ArticlesListResponse,
  ArticleViewRecord,
  CreateArticlePayload,
  ListArticlesParams,
  ListMyArticlesParams,
} from "@/types/articles";
import type { DetailPageContent } from "@/types/detail";
import type { ModerationKpiCounts } from "@/types/moderation";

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
  return readAuthToken(explicit, readDevOnlyEnvToken("FEATURED_API_TOKEN"));
}

function articlesAuthHeaders(token: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    "Content-Type": "application/json",
    "x-tenant-id": ARTICLES_TENANT_ID,
  };
  if (token) {
    Object.assign(headers, authHeadersFromToken(token));
  }
  return headers;
}

function appendOptionalFilterFields(
  target: Record<string, unknown>,
  optional: Array<[string, unknown]>,
): void {
  for (const [key, value] of optional) {
    if (value === undefined || value === null) continue;
    if (typeof value === "string" && value.trim() === "") continue;
    target[key] = typeof value === "string" ? value.trim() : value;
  }
}

/** Omit empty-string filters; always keep page + offset. */
function compactListBody(params: ListArticlesParams): Record<string, unknown> {
  const page = Math.max(1, Math.floor(params.page ?? 1));
  const offset = clampArticlesPageSize(params.offset);
  const body: Record<string, unknown> = { page, offset };

  appendOptionalFilterFields(body, [
    ["article_status", params.article_status],
    ["article_title", params.article_title],
    ["category_name", params.category_name],
    ["author_name", params.author_name],
    ["author_country", params.author_country],
    ["author_user_mbp_id", params.author_user_mbp_id],
  ]);

  return body;
}

function compactMyArticlesFilters(
  params: ListMyArticlesParams,
): Record<string, unknown> {
  const page = Math.max(1, Math.floor(params.page ?? 1));
  const offset = clampArticlesPageSize(params.offset);
  const body: Record<string, unknown> = { page, offset };

  appendOptionalFilterFields(body, [
    ["article_status", params.article_status],
    ["article_title", params.article_title],
    ["category_name", params.category_name],
    ["tag_name", params.tag_name],
    ["author_name", params.author_name],
    ["author_country", params.author_country],
    ["author_state", params.author_state],
    ["author_district", params.author_district],
  ]);

  return body;
}

function hasMyArticlesFilterCriteria(
  params: ListMyArticlesParams,
): boolean {
  return [
    params.article_status,
    params.article_title,
    params.category_name,
    params.tag_name,
    params.author_name,
    params.author_country,
    params.author_state,
    params.author_district,
  ].some(
    (value) =>
      value !== undefined &&
      value !== null &&
      (typeof value !== "string" || value.trim() !== ""),
  );
}

function buildMyArticlesQuery(params: ListMyArticlesParams): string {
  const filters = compactMyArticlesFilters(params);
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `?${query}` : "";
}

function extractMessage(payload: unknown, fallback: string): string {
  if (!payload || typeof payload !== "object") return fallback;
  const record = payload as Record<string, unknown>;
  if (typeof record.message === "string" && record.message.trim()) {
    return record.message.trim();
  }
  if (typeof record.error === "string" && record.error.trim()) {
    return record.error.trim();
  }
  return fallback;
}

const ARTICLES_DEFAULT_META_LIMIT = 20;

function normalizeListResponse(json: unknown): ArticlesListResponse {
  if (!json || typeof json !== "object") {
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
    typeof root.data === "object" &&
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

function unwrapData<T>(json: unknown): T {
  if (json && typeof json === "object" && "data" in json) {
    return (json as { data: T }).data;
  }
  return json as T;
}

function cleanArticlePathId(id: string | number): string {
  const cleanId = String(id).split("?")[0]?.split("#")[0]?.trim() ?? "";
  if (!cleanId || cleanId === "undefined" || cleanId === "null") {
    throw toArticlesApiError("Article id is missing or invalid.", 400);
  }
  return cleanId;
}

function normalizeEngagement(
  raw: unknown,
  fallbackId: string,
): ArticleEngagement {
  const data =
    raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const numericFallback = Number(fallbackId);
  return {
    article_id:
      typeof data.article_id === "number" && Number.isFinite(data.article_id)
        ? Math.trunc(data.article_id)
        : Number.isFinite(numericFallback) && numericFallback > 0
          ? Math.trunc(numericFallback)
          : 0,
    view_count: Math.max(0, Math.floor(Number(data.view_count) || 0)),
    like_count: Math.max(0, Math.floor(Number(data.like_count) || 0)),
    liked_by_me: Boolean(data.liked_by_me),
  };
}

type ArticlesFetchInit = {
  method: "GET" | "POST" | "PATCH" | "DELETE";
  path: string;
  body?: unknown;
  token?: string;
  /** When true, missing cookie token is OK (x-tenant-id only). */
  authOptional?: boolean;
};

async function articlesRequest<T>(init: ArticlesFetchInit): Promise<T> {
  const token = readArticlesToken(init.token);
  if (!token && !init.authOptional) {
    throw toArticlesApiError(
      "Articles auth token is missing. Please sign in again so cookie `token` is available.",
      401,
    );
  }

  const response = await fetchWithTimeout(buildArticlesUrl(init.path), {
    method: init.method,
    headers: articlesAuthHeaders(token || null),
    cache: "no-store",
    ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
  });

  let json: unknown = null;
  try {
    json = await response.json();
  } catch {
    json = null;
  }

  if (!response.ok) {
    const record =
      json && typeof json === "object"
        ? (json as Record<string, unknown>)
        : null;
    throw toArticlesApiError(
      extractMessage(json, `Articles request failed (${response.status})`),
      response.status,
      typeof record?.error_code === "string" ? record.error_code : undefined,
      record?.errors && typeof record.errors === "object"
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
    method: "POST",
    path: "/articles/post-article",
    body: payload,
    token: options?.token,
  });

  if (json && typeof json === "object" && "data" in json) {
    return (json as { data: unknown }).data;
  }
  return json;
}

/**
 * PATCH /articles/:id — update an existing article (edit flow).
 * Auth: Bearer + x-tenant-id.
 */
export async function updateArticle(
  id: string | number,
  payload: CreateArticlePayload,
  options?: { token?: string },
): Promise<ArticleApiItem | CreateArticlePayload | unknown> {
  const cleanId = cleanArticlePathId(id);
  const json = await articlesRequest<unknown>({
    method: "PATCH",
    path: `/articles/${encodeURIComponent(cleanId)}`,
    body: payload,
    token: options?.token,
  });

  if (json && typeof json === "object" && "data" in json) {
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
    method: "POST",
    path: "/articles",
    body: compactListBody(params),
    token: options?.token,
  });
  return normalizeListResponse(json);
}

/**
 * List or filter the signed-in author's articles.
 * GET /articles/my-articles when only paging; POST when filter fields are set.
 */
export async function fetchMyArticles(
  params: ListMyArticlesParams = {},
  options?: { token?: string },
): Promise<ArticlesListResponse> {
  if (hasMyArticlesFilterCriteria(params)) {
    const json = await articlesRequest<unknown>({
      method: "POST",
      path: "/articles/my-articles",
      body: compactMyArticlesFilters(params),
      token: options?.token,
    });
    return normalizeListResponse(json);
  }

  const json = await articlesRequest<unknown>({
    method: "GET",
    path: `/articles/my-articles${buildMyArticlesQuery(params)}`,
    token: options?.token,
  });
  return normalizeListResponse(json);
}

/** Moderation dashboard KPI — POST /articles/fetch-article-kpi. */
export async function fetchArticleModerationKpi(options?: {
  token?: string;
}): Promise<ModerationKpiCounts> {
  if (!isArticlesApiConfigured()) {
    return {
      ...EMPTY_MODERATION_KPI,
      this_week: { ...EMPTY_MODERATION_KPI.this_week },
    };
  }

  const json = await articlesRequest<unknown>({
    method: "POST",
    path: "/articles/fetch-article-kpi",
    body: {},
    token: options?.token,
  });

  return normalizeModerationKpiEnvelope(json);
}

/**
 * GET /articles/:id — fetch a single article by UUID or numeric article_id.
 */
export async function getArticle(
  id: string | number,
  options?: { token?: string },
): Promise<ArticleApiItem> {
  const cleanId = cleanArticlePathId(id);

  const json = await articlesRequest<unknown>({
    method: "GET",
    path: `/articles/${encodeURIComponent(cleanId)}`,
    token: options?.token,
  });

  if (json && typeof json === "object" && "data" in json) {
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
 * GET /articles/:id/engagement — view/like counts.
 * Auth: x-tenant-id required; Bearer optional.
 */
export async function getArticleEngagement(
  id: string | number,
  options?: { token?: string },
): Promise<ArticleEngagement> {
  const cleanId = cleanArticlePathId(id);
  const json = await articlesRequest<unknown>({
    method: "GET",
    path: `/articles/${encodeURIComponent(cleanId)}/engagement`,
    token: options?.token,
    authOptional: true,
  });
  return normalizeEngagement(unwrapData(json), cleanId);
}

/**
 * POST /articles/:id/like — like an article.
 * Auth: Bearer + x-tenant-id. Duplicate like → 409.
 */
export async function likeArticle(
  id: string | number,
  options?: { token?: string },
): Promise<ArticleEngagement | unknown> {
  const cleanId = cleanArticlePathId(id);
  const json = await articlesRequest<unknown>({
    method: "POST",
    path: `/articles/${encodeURIComponent(cleanId)}/like`,
    token: options?.token,
  });
  const data = unwrapData(json);
  if (data && typeof data === "object" && "view_count" in (data as object)) {
    return normalizeEngagement(data, cleanId);
  }
  return data;
}

/**
 * DELETE /articles/:id/like — remove like.
 * Auth: Bearer + x-tenant-id. Missing like → 404.
 */
export async function unlikeArticle(
  id: string | number,
  options?: { token?: string },
): Promise<ArticleEngagement | unknown> {
  const cleanId = cleanArticlePathId(id);
  const json = await articlesRequest<unknown>({
    method: "DELETE",
    path: `/articles/${encodeURIComponent(cleanId)}/like`,
    token: options?.token,
  });
  const data = unwrapData(json);
  if (data && typeof data === "object" && "view_count" in (data as object)) {
    return normalizeEngagement(data, cleanId);
  }
  return data;
}

/**
 * POST /articles/:id/view — record a view (201).
 * Auth: x-tenant-id required; Bearer optional.
 */
export async function recordArticleView(
  id: string | number,
  options?: { token?: string },
): Promise<ArticleViewRecord> {
  const cleanId = cleanArticlePathId(id);
  const json = await articlesRequest<unknown>({
    method: "POST",
    path: `/articles/${encodeURIComponent(cleanId)}/view`,
    token: options?.token,
    authOptional: true,
  });
  const data = unwrapData<Record<string, unknown>>(json);
  const numericFallback = Number(cleanId);
  return {
    article_id:
      typeof data.article_id === "number" && Number.isFinite(data.article_id)
        ? Math.trunc(data.article_id)
        : Number.isFinite(numericFallback) && numericFallback > 0
          ? Math.trunc(numericFallback)
          : 0,
    view_id:
      typeof data.view_id === "number" && Number.isFinite(data.view_id)
        ? Math.trunc(data.view_id)
        : 0,
    user_id:
      typeof data.user_id === "number" && Number.isFinite(data.user_id)
        ? Math.trunc(data.user_id)
        : 0,
    viewed_at:
      typeof data.viewed_at === "string" && data.viewed_at.trim()
        ? data.viewed_at.trim()
        : new Date().toISOString(),
    view_count: Math.max(0, Math.floor(Number(data.view_count) || 0)),
  };
}

/**
 * Load published article detail for the public `/articles/[id]` page.
 * Accepts UUID or numeric `article_id` from the featured placement.
 */
export async function getArticleDetailContent(
  id: string,
  options?: { token?: string },
): Promise<DetailPageContent | null> {
  const trimmed = id.split("?")[0]?.split("#")[0]?.trim() ?? "";
  if (!trimmed || trimmed === "undefined" || trimmed === "null") {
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
