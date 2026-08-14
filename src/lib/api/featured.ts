/**
 * Client for the Success Stories featured-placement API
 * (`POST /success-stories/v1/*`). All routes require portal JWT
 * (cookie `token` → Bearer + `token` headers, with env fallback).
 */
import {
  FEATURED_REVALIDATE_SECONDS,
  buildFeaturedUrl,
} from '@/lib/api/featured-config';
import { authHeadersFromToken, readAuthToken, readDevOnlyEnvToken } from '@/lib/auth-token';
import { fetchWithTimeout } from '@/lib/fetch-with-timeout';
import type {
  CreateFeaturedPayload,
  FeaturedApiError,
  FeaturedContent,
  FeaturedEnvelope,
  FeaturedErrorCode,
  FeaturedErrorData,
  FeaturedListParams,
  FeaturedPaginatedApiData,
  FeaturedPaginatedData,
  RemoveFeaturedPayload,
  ReorderFeaturedPayload,
  ToggleFeaturedPayload,
  UpdateFeaturedPayload,
} from '@/types/featured';

const ERROR_MESSAGES: Record<string, string> = {
  DUPLICATE_FEATURED_CONTENT:
    'This content is already featured in this category.',
  DUPLICATE_POSITION: 'That featured position is already taken in this category.',
  FEATURED_LIMIT_EXCEEDED:
    'You can feature at most 3 active items per content type.',
  FEATURED_CONTENT_EXPIRED:
    'Expired featured items cannot be re-enabled. Update the end date first.',
  FEATURED_CONTENT_NOT_FOUND: 'Featured placement was not found.',
  NOT_FOUND: 'Featured placement was not found.',
  VALIDATION_ERROR: 'Please check the featured fields and try again.',
  RATE_LIMIT_EXCEEDED: 'Too many requests. Please wait a moment and try again.',
};

const FEATURED_LIST_PAGE_SIZE = 100;
const FEATURED_LIST_MAX_PAGES = 50;

const FEATURED_V1 = '/success-stories/v1';

export function getFeaturedErrorMessage(
  errorCode?: FeaturedErrorCode,
  fallback?: string,
): string {
  if (errorCode && ERROR_MESSAGES[errorCode]) {
    return ERROR_MESSAGES[errorCode];
  }
  return fallback?.trim() || 'Featured request failed.';
}

function toFeaturedApiError(
  message: string,
  status: number,
  errorCode?: FeaturedErrorCode,
  errors?: Record<string, unknown>,
): FeaturedApiError {
  return Object.assign(new Error(message), {
    status,
    error_code: errorCode,
    errors,
  });
}

function isFlatPaginatedData(
  data: FeaturedContent[] | FeaturedPaginatedApiData | FeaturedPaginatedData | null | undefined,
): data is FeaturedPaginatedApiData {
  return Boolean(
    data &&
      typeof data === 'object' &&
      !Array.isArray(data) &&
      Array.isArray((data as FeaturedPaginatedApiData).items) &&
      typeof (data as FeaturedPaginatedApiData).current_page === 'number',
  );
}

function isNestedPaginatedData(
  data: FeaturedContent[] | FeaturedPaginatedApiData | FeaturedPaginatedData | null | undefined,
): data is FeaturedPaginatedData {
  return Boolean(
    data &&
      typeof data === 'object' &&
      !Array.isArray(data) &&
      Array.isArray((data as FeaturedPaginatedData).items) &&
      (data as FeaturedPaginatedData).meta &&
      typeof (data as FeaturedPaginatedData).meta.current_page === 'number',
  );
}

/** Normalize API list/paginated payloads into the client pagination shape. */
function normalizePaginated(
  data: FeaturedContent[] | FeaturedPaginatedApiData | FeaturedPaginatedData | null | undefined,
  fallbackPerPage: number,
): FeaturedPaginatedData {
  if (isNestedPaginatedData(data)) return data;
  if (isFlatPaginatedData(data)) {
    return {
      items: data.items,
      meta: {
        current_page: data.current_page,
        per_page: data.per_page,
        total: data.total,
        last_page: data.last_page,
      },
    };
  }
  const items = Array.isArray(data) ? data : [];
  return {
    items,
    meta: {
      current_page: 1,
      per_page: fallbackPerPage,
      total: items.length,
      last_page: 1,
    },
  };
}

function readFeaturedToken(explicit?: string): string {
  return readAuthToken(explicit, readDevOnlyEnvToken('FEATURED_API_TOKEN'));
}

function isFeaturedErrorData(data: unknown): data is FeaturedErrorData {
  return Boolean(
    data &&
      typeof data === 'object' &&
      !Array.isArray(data) &&
      'error_code' in data,
  );
}

function resolveFeaturedStatusCode(
  json: FeaturedEnvelope<unknown>,
  httpStatus: number,
): number {
  const payloadStatus = Number(json.status_code);
  if (Number.isFinite(payloadStatus) && payloadStatus > 0) {
    return payloadStatus;
  }
  return httpStatus;
}

function isFeaturedSuccessResponse(
  json: FeaturedEnvelope<unknown>,
  httpStatus: number,
): boolean {
  if (json.success === true) return true;
  if (json.success === false) return false;

  const statusCode = resolveFeaturedStatusCode(json, httpStatus);
  return httpStatus >= 200 && httpStatus < 300 && statusCode >= 200 && statusCode < 300;
}

function extractFeaturedFailure(
  json: FeaturedEnvelope<unknown>,
): {
  errorCode?: FeaturedErrorCode;
  errors?: Record<string, unknown>;
  message?: string;
} {
  if (json.error_code) {
    return {
      errorCode: json.error_code,
      errors: json.errors,
      message: json.message,
    };
  }

  if (isFeaturedErrorData(json.data)) {
    return {
      errorCode: json.data.error_code,
      errors: json.data.errors,
      message: json.message,
    };
  }

  return { message: json.message };
}

function unwrapFeaturedData<T>(json: FeaturedEnvelope<T>): T {
  if (json.success === true && json.data !== undefined) {
    return json.data as T;
  }

  return json.data as T;
}

type FeaturedFetchInit = RequestInit & {
  cache?: RequestCache;
  next?: { revalidate?: number | false };
  /** When false, skip auth (unused — v1 always requires JWT). */
  requireAuth?: boolean;
  token?: string;
  /** Use ISR revalidate for list fetches (still authenticated). */
  revalidate?: boolean;
};

async function featuredApi<T>(
  path: string,
  init?: FeaturedFetchInit,
): Promise<T> {
  const requireAuth = init?.requireAuth ?? true;

  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
  };

  if (init?.headers) {
    const extra = new Headers(init.headers);
    extra.forEach((value, key) => {
      headers[key] = value;
    });
  }

  if (requireAuth) {
    const token = readFeaturedToken(init?.token);
    if (!token) {
      throw toFeaturedApiError(
        'Featured auth token is missing. Please sign in again so cookie `token` is available.',
        401,
      );
    }
    Object.assign(headers, authHeadersFromToken(token));
  }

  const {
    requireAuth: _r,
    token: _t,
    revalidate: useRevalidate = true,
    ...fetchInit
  } = init ?? {};

  const res = await fetchWithTimeout(buildFeaturedUrl(path), {
    ...fetchInit,
    method: 'POST',
    headers,
    ...(useRevalidate
      ? {
          next: init?.next ?? { revalidate: FEATURED_REVALIDATE_SECONDS },
        }
      : { cache: 'no-store' as const }),
  });

  let json: FeaturedEnvelope<T>;
  try {
    json = (await res.json()) as FeaturedEnvelope<T>;
  } catch {
    throw toFeaturedApiError('Invalid response from featured API.', res.status);
  }

  if (!isFeaturedSuccessResponse(json, res.status)) {
    const failure = extractFeaturedFailure(json);
    const status = resolveFeaturedStatusCode(json, res.status);
    throw toFeaturedApiError(
      getFeaturedErrorMessage(failure.errorCode, failure.message),
      status,
      failure.errorCode,
      failure.errors,
    );
  }

  return unwrapFeaturedData(json);
}

function fetchBody(params: FeaturedListParams = {}): string {
  const body: Record<string, unknown> = {};
  if (params.category !== undefined) body.category = params.category;
  if (params.content_type !== undefined) body.content_type = params.content_type;
  if (params.featured !== undefined) body.featured = params.featured;
  if (params.include_expired !== undefined) {
    body.include_expired = params.include_expired;
  }
  if (params.limit !== undefined) body.limit = params.limit;
  if (params.per_page !== undefined) body.per_page = params.per_page;
  if (params.page !== undefined) body.page = params.page;
  return JSON.stringify(body);
}

/** List placements (non-paginated array, or paginated when `per_page` is set). */
export async function listFeatured(
  params: FeaturedListParams = {},
  options?: { token?: string; revalidate?: boolean },
): Promise<FeaturedContent[]> {
  const data = await featuredApi<
    FeaturedContent[] | FeaturedPaginatedApiData | FeaturedPaginatedData
  >(`${FEATURED_V1}/fetch-featured`, {
    body: fetchBody(params),
    requireAuth: true,
    token: options?.token,
    revalidate: options?.revalidate,
  });
  if (isFlatPaginatedData(data) || isNestedPaginatedData(data)) {
    return data.items;
  }
  return Array.isArray(data) ? data : [];
}

export async function listFeaturedPaginated(
  params: FeaturedListParams & { per_page: number },
  options?: { token?: string; revalidate?: boolean },
): Promise<FeaturedPaginatedData> {
  const data = await featuredApi<
    FeaturedContent[] | FeaturedPaginatedApiData | FeaturedPaginatedData
  >(`${FEATURED_V1}/fetch-featured`, {
    body: fetchBody(params),
    requireAuth: true,
    token: options?.token,
    revalidate: options?.revalidate,
  });
  return normalizePaginated(data, params.per_page);
}

/**
 * Walk all pages so lookups are not capped at the first 100 rows.
 */
export async function listAllFeatured(
  params: Omit<FeaturedListParams, 'limit' | 'page' | 'per_page'> = {},
  perPage = FEATURED_LIST_PAGE_SIZE,
  maxPages = FEATURED_LIST_MAX_PAGES,
  options?: { token?: string; revalidate?: boolean },
): Promise<FeaturedContent[]> {
  const all: FeaturedContent[] = [];

  for (let page = 1; page <= maxPages; page += 1) {
    const data = await listFeaturedPaginated(
      {
        ...params,
        page,
        per_page: perPage,
      },
      options,
    );
    all.push(...data.items);

    if (
      data.items.length === 0 ||
      page >= (data.meta.last_page || 1) ||
      data.items.length < perPage
    ) {
      break;
    }
  }

  return all;
}

export async function createFeatured(
  payload: CreateFeaturedPayload,
  options?: { token?: string },
): Promise<FeaturedContent> {
  return featuredApi<FeaturedContent>(`${FEATURED_V1}/post-featured`, {
    body: JSON.stringify(payload),
    requireAuth: true,
    token: options?.token,
    revalidate: false,
  });
}

export async function updateFeatured(
  id: number,
  payload: UpdateFeaturedPayload,
  options?: { token?: string },
): Promise<FeaturedContent> {
  return featuredApi<FeaturedContent>(`${FEATURED_V1}/update-featured`, {
    body: JSON.stringify({ id, ...payload }),
    requireAuth: true,
    token: options?.token,
    revalidate: false,
  });
}

export async function deleteFeatured(
  payload: RemoveFeaturedPayload,
  options?: { token?: string },
): Promise<null> {
  return featuredApi<null>(`${FEATURED_V1}/remove-featured`, {
    body: JSON.stringify(payload),
    requireAuth: true,
    token: options?.token,
    revalidate: false,
  });
}

/**
 * Resolve placement id by content keys when UI holds a stale featured row id.
 */
async function resolveFeaturedPlacementId(
  payload: RemoveFeaturedPayload,
  options?: { token?: string },
): Promise<number> {
  try {
    const items = await listAllFeatured(
      {
        content_type: payload.content_type,
        category: payload.category,
        include_expired: true,
      },
      FEATURED_LIST_PAGE_SIZE,
      10,
      { token: options?.token, revalidate: false },
    );
    const match = items.find(
      (item) =>
        item.content_type === payload.content_type &&
        item.content_id === payload.content_id &&
        item.category === payload.category,
    );
    return match?.id ?? payload.id;
  } catch {
    return payload.id;
  }
}

/**
 * Unfeature a placement (soft-off). Uses toggle + position park — not remove-featured.
 * `toggle-featured` sets status inactive; `update-featured` frees slots 1–3.
 */
export async function removeFeaturedPlacement(
  payload: RemoveFeaturedPayload,
  options?: { token?: string; featuredBy?: string },
): Promise<void> {
  const placementId = await resolveFeaturedPlacementId(payload, options);
  const featuredBy = options?.featuredBy;

  await toggleFeatured(
    {
      id: placementId,
      featured: false,
      featured_by: featuredBy,
    },
    options,
  );

  try {
    await updateFeatured(
      placementId,
      {
        featured: false,
        position: 1000 + placementId,
        featured_by: featuredBy,
        category: payload.category,
      },
      options,
    );
  } catch {
    // Toggle already unfeatured; parking position is best-effort.
  }
}

export async function reorderFeatured(
  payload: ReorderFeaturedPayload,
  options?: { token?: string },
): Promise<FeaturedContent[]> {
  const data = await featuredApi<FeaturedContent[] | null>(
    `${FEATURED_V1}/reorder-featured`,
    {
      body: JSON.stringify(payload),
      requireAuth: true,
      token: options?.token,
      revalidate: false,
    },
  );
  return Array.isArray(data) ? data : [];
}

export async function toggleFeatured(
  payload: ToggleFeaturedPayload,
  options?: { token?: string },
): Promise<FeaturedContent> {
  return featuredApi<FeaturedContent>(`${FEATURED_V1}/toggle-featured`, {
    body: JSON.stringify(payload),
    requireAuth: true,
    token: options?.token,
    revalidate: false,
  });
}

export function isFeaturedApiError(error: unknown): error is FeaturedApiError {
  return (
    error instanceof Error &&
    typeof (error as FeaturedApiError).status === 'number'
  );
}
