/**
 * Client for Success Stories articles API.
 * All calls require portal JWT (cookie `token`) + `x-tenant-id`
 * (engagement / view POST allow missing Bearer — x-tenant-id only).
 */
import { ARTICLE_API_BASE_URL } from '@/constants/constants';
import { TENANT_ID } from '@/lib/env';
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
import { resolveArticleRouteId } from "@/lib/id-crypto/route-id";
import { mapArticleItemToDetailContent } from "@/lib/mappers/article-to-detail";
import { mapArticlesToModerationRows } from '@/lib/mappers/article-to-moderation';
import { loadLocationContext } from '@/lib/mappers/location-context';
import { firstNonEmpty } from '@/lib/strings';
import type {
  ArticleApiItem,
  ArticleEngagement,
  ArticleLikeMutation,
  ArticlesApiError,
  ArticlesListMeta,
  ArticlesListResponse,
  ArticleViewRecord,
  CreateArticlePayload,
  ListArticlesParams,
  ListMyArticlesParams,
} from "@/types/articles";
import type { DetailPageContent } from "@/types/detail";
import type { ModerationKpiCounts, ModerationSubmissionRow } from "@/types/moderation";

// --- Config ---

export const ARTICLES_API_BASE = ARTICLE_API_BASE_URL;

export const ARTICLES_TENANT_ID = TENANT_ID;

export const ARTICLES_DEFAULT_PAGE_SIZE = 20;
export const ARTICLES_MAX_PAGE_SIZE = 100;

export function isArticlesApiConfigured(): boolean {
  return Boolean(ARTICLES_API_BASE);
}

/** Public catalog / detail: only `article_status` 1 is live. */
export const ARTICLE_PUBLIC_PUBLISHED_STATUS = 1;

export function isPubliclyPublishedArticle(
  item: Pick<ArticleApiItem, "article_status" | "status">,
): boolean {
  if (
    typeof item.article_status === "number" &&
    Number.isFinite(item.article_status)
  ) {
    return item.article_status === ARTICLE_PUBLIC_PUBLISHED_STATUS;
  }
  const statusNum = Number(item.status);
  if (Number.isFinite(statusNum) && String(item.status ?? "").trim() !== "") {
    return statusNum === ARTICLE_PUBLIC_PUBLISHED_STATUS;
  }
  const statusStr = String(item.status ?? "")
    .toLowerCase()
    .trim();
  return statusStr === "published" || statusStr === "1";
}

export function buildArticlesUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${ARTICLES_API_BASE}${normalized}`;
}

export function clampArticlesPageSize(offset?: number): number {
  const raw =
    offset === undefined || !Number.isFinite(offset)
      ? ARTICLES_DEFAULT_PAGE_SIZE
      : Math.floor(offset);
  return Math.max(1, Math.min(ARTICLES_MAX_PAGE_SIZE, raw));
}

// --- Server API ---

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

function articlesAuthHeaders(
  token: string | null,
  options?: { jsonBody?: boolean },
): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    "x-tenant-id": ARTICLES_TENANT_ID,
  };
  // Nest rejects Content-Type: application/json with an empty body (400).
  if (options?.jsonBody) {
    headers["Content-Type"] = "application/json";
  }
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
    if (Array.isArray(value) && value.length === 0) continue;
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
    ["author_state", params.author_state],
    ["author_district", params.author_district],
    ["from_date", params.from_date],
    ["to_date", params.to_date],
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
    ["category_names", params.category_names],
    ["tag_name", params.tag_name],
    ["author_name", params.author_name],
    ["author_country", params.author_country],
    ["author_state", params.author_state],
    ["author_district", params.author_district],
    ["from_date", params.from_date],
    ["to_date", params.to_date],
  ]);

  return body;
}

function extractMessage(payload: unknown, fallback: string): string {
  if (!payload || typeof payload !== "object") return fallback;
  const record = payload as Record<string, unknown>;
  const nestedData =
    record.data && typeof record.data === "object" && !Array.isArray(record.data)
      ? (record.data as Record<string, unknown>)
      : null;

  const fromErrors =
    formatValidationErrors(record.errors) ||
    formatValidationErrors(nestedData?.errors) ||
    formatValidationErrors(record.error_details) ||
    formatValidationErrors(nestedData?.error_details) ||
    formatAjvDetails(record.details) ||
    formatAjvDetails(nestedData?.details);

  let base = "";
  if (typeof record.message === "string" && record.message.trim()) {
    base = record.message.trim();
  } else if (Array.isArray(record.message)) {
    base = record.message
      .filter((part): part is string => typeof part === "string" && part.trim() !== "")
      .join("; ");
  } else if (typeof record.error === "string" && record.error.trim()) {
    base = record.error.trim();
  }

  // Prefer structured field errors; never append raw JSON bodies (SAST-006).
  if (base && fromErrors) return `${base}: ${fromErrors}`;
  if (fromErrors) return fromErrors;
  if (base) return base;
  return fallback;
}

/** Flatten Nest / API `errors` maps into a short readable string. */
function formatValidationErrors(errors: unknown): string {
  if (!errors || typeof errors !== "object") return "";

  const parts: string[] = [];
  for (const [field, value] of Object.entries(errors as Record<string, unknown>)) {
    if (typeof value === "string" && value.trim()) {
      parts.push(`${field}: ${value.trim()}`);
      continue;
    }
    if (Array.isArray(value)) {
      const msgs = value
        .map((item) => {
          if (typeof item === "string") return item.trim();
          if (item && typeof item === "object" && "message" in item) {
            const msg = (item as { message?: unknown }).message;
            return typeof msg === "string" ? msg.trim() : "";
          }
          return "";
        })
        .filter(Boolean);
      if (msgs.length) parts.push(`${field}: ${msgs.join(", ")}`);
      continue;
    }
    if (value && typeof value === "object") {
      const nested = formatValidationErrors(value);
      if (nested) parts.push(`${field}: ${nested}`);
    }
  }
  return parts.join("; ");
}

/** AJV-style `details: [{ instancePath, message }]` from articles API. */
function formatAjvDetails(details: unknown): string {
  if (!Array.isArray(details) || details.length === 0) return "";
  return details
    .map((item) => {
      if (!item || typeof item !== "object") return "";
      const row = item as {
        instancePath?: unknown;
        message?: unknown;
      };
      const path =
        typeof row.instancePath === "string" ? row.instancePath.replace(/^\//, "") : "";
      const msg = typeof row.message === "string" ? row.message.trim() : "";
      if (!msg) return "";
      return path ? `${path}: ${msg}` : msg;
    })
    .filter(Boolean)
    .join("; ");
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

function cleanArticleId(id: string | number): number {
  const cleanId = String(id).split("?")[0]?.split("#")[0]?.trim() ?? "";
  if (!cleanId || cleanId === "undefined" || cleanId === "null") {
    throw toArticlesApiError("Article id is missing or invalid.", 400);
  }
  const numericId = Number(cleanId);
  if (!Number.isFinite(numericId) || numericId < 1) {
    throw toArticlesApiError("Article id is missing or invalid.", 400);
  }
  return Math.trunc(numericId);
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

function normalizeLikeMutation(
  raw: unknown,
  fallbackId: number,
): ArticleLikeMutation {
  const data =
    raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const result: ArticleLikeMutation = {
    article_id:
      typeof data.article_id === "number" && Number.isFinite(data.article_id)
        ? Math.trunc(data.article_id)
        : fallbackId,
    like_count: Math.max(0, Math.floor(Number(data.like_count) || 0)),
    liked_by_me: Boolean(data.liked_by_me),
  };
  if (typeof data.user_id === "number" && Number.isFinite(data.user_id)) {
    result.user_id = Math.trunc(data.user_id);
  }
  if (typeof data.created_at === "string" && data.created_at.trim()) {
    result.created_at = data.created_at.trim();
  }
  if (typeof data.view_count === "number" && Number.isFinite(data.view_count)) {
    result.view_count = Math.max(0, Math.trunc(data.view_count));
  }
  return result;
}

type ArticlesFetchInit = {
  method: "POST";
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

  // POST without an explicit body still needs `{}` + JSON content-type
  // so Nest body parsing does not 400 on empty payloads.
  const needsJsonBody =
    init.body !== undefined ||
    init.method === "POST" ||
    init.method === "PATCH";
  const payload = init.body !== undefined ? init.body : needsJsonBody ? {} : undefined;

  const response = await fetchWithTimeout(buildArticlesUrl(init.path), {
    method: init.method,
    headers: articlesAuthHeaders(token || null, {
      jsonBody: payload !== undefined,
    }),
    cache: "no-store",
    ...(payload !== undefined ? { body: JSON.stringify(payload) } : {}),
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
    console.error(
      `[articles] ${init.method} ${init.path} failed (${response.status})`,
      json ?? "(empty body)",
    );
    throw toArticlesApiError(
      extractMessage(json, `Articles request failed (${response.status})`),
      response.status,
      typeof record?.error_code === "string"
        ? record.error_code
        : typeof record?.code === "string"
          ? record.code
          : undefined,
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
  // Tenant goes only via `x-tenant-id` header — body `tenantId` breaks Nest whitelist validation.
  const { tenantId: _omitTenant, ...body } = payload;
  const json = await articlesRequest<unknown>({
    method: "POST",
    path: "/articles/post-article",
    body,
    token: options?.token,
  });

  if (json && typeof json === "object" && "data" in json) {
    return (json as { data: unknown }).data;
  }
  return json;
}

/**
 * POST /articles/update-article — status-only moderation update.
 * Publish: `{ article_id, article_status: 1 }`
 * Unpublish: `{ article_id, article_status: 0 }`
 * Reject: `{ article_id, article_status: 2, rejection_reason?, rejection_description? }`.
 */
export type UpdateArticleModerationStatusPayload = {
  article_id: number;
  article_status: 0 | 1 | 2;
  rejection_reason?: string;
  rejection_description?: string;
};

export async function updateArticleModerationStatus(
  payload: UpdateArticleModerationStatusPayload,
  options?: { token?: string },
): Promise<void> {
  await articlesRequest<unknown>({
    method: "POST",
    path: "/articles/update-article",
    body: payload,
    token: options?.token,
  });
}

/**
 * POST /articles/update-article — update an existing article (edit flow).
 * Auth: Bearer + x-tenant-id.
 */
export async function updateArticle(
  id: string | number,
  payload: CreateArticlePayload,
  options?: { token?: string },
): Promise<ArticleApiItem | CreateArticlePayload | unknown> {
  const articleId = cleanArticleId(id);
  const { tenantId: _omitTenant, ...rest } = payload;
  const json = await articlesRequest<unknown>({
    method: "POST",
    path: "/articles/update-article",
    body: { article_id: articleId, ...rest },
    token: options?.token,
  });

  if (json && typeof json === "object") {
    if ("article" in json && json.article && typeof json.article === "object") {
      return json.article;
    }
    if ("data" in json) {
      return (json as { data: unknown }).data;
    }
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
 * Published-only page for the public home. Uses the articles API (source of
 * truth for unpublish) when a portal token is available. Returns `null` when
 * unauthenticated or the request fails so callers can fall back to ELK.
 */
export async function listPublishedArticlesPage(params: {
  page: number;
  limit: number;
  from_date?: string;
  to_date?: string;
  author_state?: string | string[];
  author_district?: string | string[];
  category_name?: string;
  token?: string;
}): Promise<ArticlesListResponse | null> {
  if (!isArticlesApiConfigured()) return null;
  const token = readArticlesToken(params.token);
  if (!token) return null;

  const fromDate = (params.from_date ?? "").trim();
  const toDate = (params.to_date ?? "").trim();
  const categoryName = (params.category_name ?? "").trim();

  try {
    return await listArticles(
      {
        article_status: ARTICLE_PUBLIC_PUBLISHED_STATUS,
        page: params.page,
        offset: params.limit,
        ...(fromDate ? { from_date: fromDate } : {}),
        ...(toDate ? { to_date: toDate } : {}),
        ...(params.author_state ? { author_state: params.author_state } : {}),
        ...(params.author_district
          ? { author_district: params.author_district }
          : {}),
        ...(categoryName ? { category_name: categoryName } : {}),
      },
      { token },
    );
  } catch (error) {
    console.warn("[articles] Published list failed:", error);
    return null;
  }
}

/**
 * POST /articles/my-articles — paginated list for the signed-in author (JWT).
 * Optional filters in request body.
 */
export async function fetchMyArticles(
  params: ListMyArticlesParams = {},
  options?: { token?: string },
): Promise<ArticlesListResponse> {
  const json = await articlesRequest<unknown>({
    method: "POST",
    path: "/articles/my-articles",
    body: compactMyArticlesFilters(params),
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
 * POST /articles/fetch-article — fetch a single article by numeric article_id.
 */
export async function getArticle(
  id: string | number,
  options?: { token?: string },
): Promise<ArticleApiItem> {
  const articleId = cleanArticleId(id);

  const json = await articlesRequest<unknown>({
    method: "POST",
    path: "/articles/fetch-article",
    body: { article_id: articleId },
    token: options?.token,
  });

  if (json && typeof json === "object" && "data" in json) {
    const data = (json as { data: ArticleApiItem }).data;
    return {
      ...data,
      article_id: data.article_id ?? articleId,
    };
  }
  return json as ArticleApiItem;
}

/**
 * POST /articles/fetch-article-engagement — view/like counts.
 * Auth: x-tenant-id required; Bearer optional.
 */
export async function getArticleEngagement(
  id: string | number,
  options?: { token?: string },
): Promise<ArticleEngagement> {
  const articleId = cleanArticleId(id);
  const json = await articlesRequest<unknown>({
    method: "POST",
    path: "/articles/fetch-article-engagement",
    body: { article_id: articleId },
    token: options?.token,
    authOptional: true,
  });
  return normalizeEngagement(unwrapData(json), String(articleId));
}

/**
 * POST /articles/like-article — like an article.
 * Auth: Bearer + x-tenant-id. Duplicate like → 409.
 */
export async function likeArticle(
  id: string | number,
  options?: { token?: string },
): Promise<ArticleLikeMutation> {
  const articleId = cleanArticleId(id);
  const json = await articlesRequest<unknown>({
    method: "POST",
    path: "/articles/like-article",
    body: { article_id: articleId },
    token: options?.token,
  });
  return normalizeLikeMutation(unwrapData(json), articleId);
}

/**
 * POST /articles/unlike-article — remove like.
 * Auth: Bearer + x-tenant-id. Missing like → 404.
 */
export async function unlikeArticle(
  id: string | number,
  options?: { token?: string },
): Promise<ArticleLikeMutation> {
  const articleId = cleanArticleId(id);
  const json = await articlesRequest<unknown>({
    method: "POST",
    path: "/articles/unlike-article",
    body: { article_id: articleId },
    token: options?.token,
  });
  return normalizeLikeMutation(unwrapData(json), articleId);
}

/**
 * POST /articles/record-article-view — record a view (201).
 * Auth: x-tenant-id required; Bearer optional.
 */
export async function recordArticleView(
  id: string | number,
  options?: { token?: string },
): Promise<ArticleViewRecord> {
  const articleId = cleanArticleId(id);
  const json = await articlesRequest<unknown>({
    method: "POST",
    path: "/articles/record-article-view",
    body: { article_id: articleId },
    token: options?.token,
    authOptional: true,
  });
  const data = unwrapData<Record<string, unknown>>(json);
  return {
    article_id:
      typeof data.article_id === "number" && Number.isFinite(data.article_id)
        ? Math.trunc(data.article_id)
        : articleId,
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

/** My Stories view — load detail via POST /articles/fetch-article (auth required). */
export async function fetchArticleDetailFromManagementInBrowser(
  id: string,
): Promise<DetailPageContent | null> {
  const articleId = resolveArticleRouteId(id);
  if (!articleId) return null;

  try {
    const article = await getArticle(articleId);
    return mapArticleItemToDetailContent({
      ...article,
      article_id: article.article_id ?? articleId,
    });
  } catch (error) {
    console.error(
      `[articles] Management detail fetch failed for id=${id}:`,
      error,
    );
    return null;
  }
}

/** Public article page — live status from articles API when signed in; ELK otherwise. */
export async function fetchArticleDetailFromElkInBrowser(
  id: string,
): Promise<DetailPageContent | null> {
  const articleId = resolveArticleRouteId(id);
  if (!articleId) return null;

  const token = readArticlesToken();
  if (token) {
    try {
      const article = await getArticle(articleId, { token });
      if (!isPubliclyPublishedArticle(article)) return null;
      return mapArticleItemToDetailContent({
        ...article,
        article_id: article.article_id ?? articleId,
      });
    } catch (error) {
      console.error(
        `[articles] Published detail fetch failed for id=${id}:`,
        error,
      );
      return null;
    }
  }

  try {
    const { fetchArticleByIdFromSearchApi } = await import(
      '@/lib/api/search-content'
    );
    const article = await fetchArticleByIdFromSearchApi(articleId);
    if (!article) return null;

    return mapArticleItemToDetailContent({
      ...article,
      article_id: articleId,
    });
  } catch (error) {
    console.error(`[articles] ELK detail fetch failed for id=${id}:`, error);
    return null;
  }
}

/**
 * Load published article detail for the public `/articles/[id]` page.
 * Accepts UUID or numeric `article_id` from the featured placement.
 * Merges fetch-article-engagement so liked_by_me is correct on first paint.
 */
export async function getArticleDetailContent(
  id: string,
  options?: { token?: string },
): Promise<DetailPageContent | null> {
  const trimmed = id.split("?")[0]?.split("#")[0]?.trim() ?? "";
  if (!trimmed || trimmed === "undefined" || trimmed === "null") {
    return null;
  }

  const routeArticleId = resolveArticleRouteId(trimmed);
  const fetchKey = routeArticleId > 0 ? routeArticleId : trimmed;

  // Signed-in public detail: articles API is the publish-state source of truth.
  // Do not fall through to ELK — it has no article_status and keeps unpublished docs.
  if (options?.token) {
    try {
      const article = await getArticle(fetchKey, options);
      if (!isPubliclyPublishedArticle(article)) return null;
      const articleId =
        article.article_id ??
        (Number.isFinite(Number(trimmed)) && Number(trimmed) > 0
          ? Math.trunc(Number(trimmed))
          : undefined);

      return mapArticleItemToDetailContent({
        ...article,
        article_id: articleId,
        engagement: article.engagement,
      });
    } catch {
      return null;
    }
  }

  // 1. Try ELK search API first when article id is resolved
  if (routeArticleId > 0) {
    try {
      const { fetchArticleByIdFromSearchApi } = await import(
        '@/lib/api/search-content'
      );
      const elkArticle = await fetchArticleByIdFromSearchApi(routeArticleId);
      if (elkArticle) {
        return mapArticleItemToDetailContent({
          ...elkArticle,
          article_id: routeArticleId,
        });
      }
    } catch {
      // Fall through to backend API
    }
  }

  // 2. Fallback to primary backend API
  try {
    const article = await getArticle(fetchKey, options);
    const articleId =
      article.article_id ??
      (Number.isFinite(Number(trimmed)) && Number(trimmed) > 0
        ? Math.trunc(Number(trimmed))
        : undefined);

    let engagement = article.engagement;

    return mapArticleItemToDetailContent({
      ...article,
      article_id: articleId,
      engagement,
    });
  } catch (error) {
    console.error(`[articles] Failed to load detail for id=${trimmed}:`, error);
    return null;
  }
}

// --- Moderation listing ---

const ARTICLE_MODERATION_STATUS_CODES = {
  unpublished: 0,
  published: 1,
  rejected: 2,
  pending: 3,
} as const;

export type ArticleModerationQueue = 'pending' | 'approved';

export const ARTICLE_QUEUE_STATUS: Record<ArticleModerationQueue, number> = {
  pending: ARTICLE_MODERATION_STATUS_CODES.pending,
  approved: ARTICLE_MODERATION_STATUS_CODES.published,
};

/** Approved submissions: published (1) and unpublished (0). */
export const ARTICLE_APPROVED_LIST_STATUSES = [
  ARTICLE_MODERATION_STATUS_CODES.published,
  ARTICLE_MODERATION_STATUS_CODES.unpublished,
] as const;

export type FetchArticleModerationRowsParams = {
  queue: ArticleModerationQueue;
  title?: string;
  category?: string;
  authorName?: string;
  mbpId?: string;
  /** Range filter — From date (YYYY-MM-DD). */
  dateFrom?: string;
  /** Range filter — To date (YYYY-MM-DD). */
  dateTo?: string;
  /** Author state name(s). */
  states?: string[];
  /** Author district name(s). */
  districts?: string[];
  page?: number;
  pageSize?: number;
  token?: string;
};

/** Name list → single value / array / undefined for the list payload. */
function toArticleNameFilter(
  values?: string[],
): string | string[] | undefined {
  const items = (values ?? []).map((value) => value.trim()).filter(Boolean);
  if (items.length === 0) return undefined;
  return items.length === 1 ? items[0] : items;
}

export async function fetchArticleModerationRows(
  params: FetchArticleModerationRowsParams,
): Promise<{ rows: ModerationSubmissionRow[]; total: number }> {
  if (!isArticlesApiConfigured()) {
    return { rows: [], total: 0 };
  }

  const page = Math.max(1, Math.floor(params.page ?? 1));
  const pageSize = Math.min(
    ARTICLES_MAX_PAGE_SIZE,
    Math.max(
      1,
      Math.floor(params.pageSize ?? ARTICLES_DEFAULT_PAGE_SIZE),
    ),
  );

  const fromDate = (params.dateFrom ?? '').trim();
  const toDate = (params.dateTo ?? '').trim();
  const authorState = toArticleNameFilter(params.states);
  const authorDistrict = toArticleNameFilter(params.districts);
  const listFilters = {
    page,
    offset: pageSize,
    article_title: params.title,
    category_name: params.category,
    author_name: params.authorName,
    author_user_mbp_id: params.mbpId,
    ...(fromDate ? { from_date: fromDate } : {}),
    ...(toDate ? { to_date: toDate } : {}),
    ...(authorState ? { author_state: authorState } : {}),
    ...(authorDistrict ? { author_district: authorDistrict } : {}),
  };
  const listOptions = { token: params.token };

  const result =
    params.queue === 'approved'
      ? await listApprovedArticles(listFilters, listOptions)
      : await listArticles(
          {
            ...listFilters,
            article_status: ARTICLE_QUEUE_STATUS.pending,
          },
          listOptions,
        );

  const locationContext = await loadLocationContext(
    result.data.map((item) => ({
      stateName: firstNonEmpty(item.state_name, item.author_state),
      districtName: firstNonEmpty(item.district_name, item.author_district),
      stateId: item.author_state_id,
      districtId: item.author_district_id,
    })),
  );

  return {
    rows: mapArticlesToModerationRows(result.data, params.queue, {
      states: locationContext.states,
      districts: locationContext.districts,
    }),
    total: result.meta.total,
  };
}

/**
 * Fetch a contiguous slice from one article_status list.
 * Always uses the UI page size as `offset` so Network payloads match the table.
 * `start` is a 0-based index into that status's full result set.
 */
async function fetchArticlesStatusRange(
  article_status: number,
  start: number,
  count: number,
  pageSize: number,
  filters: Omit<ListArticlesParams, 'article_status' | 'page' | 'offset'>,
  options?: { token?: string },
): Promise<{ items: ArticleApiItem[]; total: number }> {
  const safeStart = Math.max(0, Math.floor(start));
  const safeCount = Math.max(0, Math.floor(count));
  const limit = clampArticlesPageSize(pageSize);

  // Totals-only: still send the same page size as the UI (never offset: 1).
  if (safeCount === 0) {
    const probe = await listArticles(
      { ...filters, article_status, page: 1, offset: limit },
      options,
    );
    return { items: [], total: probe.meta.total ?? 0 };
  }

  const items: ArticleApiItem[] = [];
  let total = 0;
  let page = Math.floor(safeStart / limit) + 1;
  let skip = safeStart % limit;

  while (items.length < safeCount) {
    const result = await listArticles(
      { ...filters, article_status, page, offset: limit },
      options,
    );
    total = result.meta.total ?? 0;
    if (safeStart >= total || result.data.length === 0) break;

    const batch = result.data.slice(skip);
    skip = 0;
    for (const item of batch) {
      items.push(item);
      if (items.length >= safeCount) break;
    }

    if (result.data.length < limit) break;
    page += 1;
  }

  return { items: items.slice(0, safeCount), total };
}

/**
 * Approved queue = published (1) + unpublished (0) as one continuous list.
 * Paginate published first, then fill the remainder from unpublished.
 * Request `page` / `offset` always match the moderation table page size.
 */
async function listApprovedArticles(
  filters: Omit<ListArticlesParams, 'article_status'>,
  options?: { token?: string },
): Promise<ArticlesListResponse> {
  const page = Math.max(1, Math.floor(filters.page ?? 1));
  const pageSize = clampArticlesPageSize(filters.offset);
  const rangeStart = (page - 1) * pageSize;
  const sharedFilters: Omit<ListArticlesParams, 'article_status' | 'page' | 'offset'> =
    {
      article_title: filters.article_title,
      category_name: filters.category_name,
      author_name: filters.author_name,
      author_country: filters.author_country,
      author_user_mbp_id: filters.author_user_mbp_id,
      author_state: filters.author_state,
      author_district: filters.author_district,
      from_date: filters.from_date,
      to_date: filters.to_date,
    };

  const published = await fetchArticlesStatusRange(
    ARTICLE_MODERATION_STATUS_CODES.published,
    rangeStart,
    pageSize,
    pageSize,
    sharedFilters,
    options,
  );

  const remaining = Math.max(0, pageSize - published.items.length);
  const unpublishedStart = Math.max(
    0,
    rangeStart + published.items.length - published.total,
  );
  const unpublished = await fetchArticlesStatusRange(
    ARTICLE_MODERATION_STATUS_CODES.unpublished,
    unpublishedStart,
    remaining,
    pageSize,
    sharedFilters,
    options,
  );

  const seen = new Set<string>();
  const data: ArticleApiItem[] = [];
  for (const item of [...published.items, ...unpublished.items]) {
    const id = String(item.article_id ?? item.id ?? '').trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    data.push(item);
  }

  const total = published.total + unpublished.total;
  return {
    data,
    meta: {
      page,
      limit: pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize) || 1),
    },
  };
}

function resolveModerationArticleId(id: string | number): number {
  const cleanId = String(id).split('?')[0]?.split('#')[0]?.trim() ?? '';
  if (!cleanId || cleanId === 'undefined' || cleanId === 'null') {
    throw new Error('Article id is missing or invalid.');
  }
  const numericId = Number(cleanId);
  if (!Number.isFinite(numericId) || numericId < 1) {
    throw new Error('Article id is missing or invalid.');
  }
  return Math.trunc(numericId);
}

export async function moderateArticleStatus(
  payload: {
    article_id: number;
    article_status: 0 | 1 | 2;
    rejection_reason?: string;
    rejection_description?: string;
  },
  options?: { token?: string },
): Promise<void> {
  if (!isArticlesApiConfigured()) {
    throw new Error('Articles API is not configured');
  }

  await updateArticleModerationStatus(payload, options);
}

export async function approveArticle(params: {
  articleId: number | string;
  token?: string;
}): Promise<void> {
  await moderateArticleStatus(
    {
      article_id: resolveModerationArticleId(params.articleId),
      article_status: ARTICLE_MODERATION_STATUS_CODES.published,
    },
    { token: params.token },
  );
}

export async function unpublishArticle(params: {
  articleId: number | string;
  token?: string;
}): Promise<void> {
  await moderateArticleStatus(
    {
      article_id: resolveModerationArticleId(params.articleId),
      article_status: ARTICLE_MODERATION_STATUS_CODES.unpublished,
    },
    { token: params.token },
  );
}

export async function rejectArticle(params: {
  articleId: number | string;
  reason?: string;
  description?: string;
  token?: string;
}): Promise<void> {
  const rejectionReason = params.reason?.trim() || 'Rejected';
  const rejectionDescription = params.description?.trim();

  await moderateArticleStatus(
    {
      article_id: resolveModerationArticleId(params.articleId),
      article_status: ARTICLE_MODERATION_STATUS_CODES.rejected,
      rejection_reason: rejectionReason,
      ...(rejectionDescription
        ? { rejection_description: rejectionDescription }
        : {}),
    },
    { token: params.token },
  );
}

