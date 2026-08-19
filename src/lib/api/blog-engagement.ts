/**
 * Server-side blog engagement client (tests and legacy server callers only).
 * UI code must use blog-engagement-client.ts — direct browser calls to WordPress.
 */
import { BLOG_WP_API_ENV_HINT } from '@/lib/env';
import {
  BLOG_MODERATION_REST,
  BLOG_WP_API_TOKEN,
  buildBlogWpUrl,
  isBlogWpApiConfigured,
} from '@/lib/api/blog-moderation';
import {
  normalizeBlogEngagement,
  normalizeBlogLikeMutation,
} from '@/lib/api/blog-engagement-normalize';
import {
  authHeadersFromToken,
  readAuthToken,
} from '@/lib/auth-token';
import { fetchWithTimeout } from '@/lib/fetch-with-timeout';
import type {
  BlogApiError,
  BlogEngagement,
  BlogLikeMutation,
  BlogViewRecord,
} from '@/types/blog';

export { normalizeBlogEngagement } from '@/lib/api/blog-engagement-normalize';

function toBlogApiError(
  message: string,
  status: number,
  errorCode?: string,
  errors?: Record<string, unknown>,
): BlogApiError {
  return Object.assign(new Error(message), {
    status,
    error_code: errorCode,
    errors,
  });
}

function resolveBlogToken(explicit?: string): string {
  return readAuthToken(explicit, BLOG_WP_API_TOKEN);
}

function cleanBlogId(id: string | number): number {
  const cleanId = String(id).split('?')[0]?.split('#')[0]?.trim() ?? '';
  if (!cleanId || cleanId === 'undefined' || cleanId === 'null') {
    throw toBlogApiError('Blog id is missing or invalid.', 400);
  }
  const numericId = Number(cleanId);
  if (!Number.isFinite(numericId) || numericId < 1) {
    throw toBlogApiError('Blog id is missing or invalid.', 400);
  }
  return Math.trunc(numericId);
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function extractMessage(json: unknown, fallback: string): string {
  const record = asRecord(json);
  const message = record?.message;
  if (typeof message === 'string' && message.trim()) return message.trim();
  if (message && typeof message === 'object') {
    const parts = Object.values(message as Record<string, unknown>).flatMap(
      (value) => {
        if (typeof value === 'string' && value.trim()) return [value.trim()];
        if (Array.isArray(value)) {
          return value.filter(
            (item): item is string =>
              typeof item === 'string' && item.trim().length > 0,
          );
        }
        return [];
      },
    );
    if (parts.length) return parts.join(' · ');
  }
  return fallback;
}

type BlogEngagementFetchInit = {
  path: string;
  body: Record<string, unknown>;
  token?: string;
  authOptional?: boolean;
};

async function blogEngagementRequest(
  init: BlogEngagementFetchInit,
): Promise<unknown> {
  if (!isBlogWpApiConfigured()) {
    throw toBlogApiError(`${BLOG_WP_API_ENV_HINT} is not configured.`, 503);
  }

  const token = resolveBlogToken(init.token);
  if (!token && !init.authOptional) {
    throw toBlogApiError(
      'Sign in required to like this story.',
      401,
    );
  }

  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  };
  if (token) {
    Object.assign(headers, authHeadersFromToken(token));
  }

  const response = await fetchWithTimeout(buildBlogWpUrl(init.path), {
    method: 'POST',
    headers,
    body: JSON.stringify(init.body),
    cache: 'no-store',
  });

  let json: unknown = null;
  try {
    json = await response.json();
  } catch {
    json = null;
  }

  if (!response.ok) {
    const record = asRecord(json);
    console.error(
      `[blogs] POST ${init.path} failed (${response.status})`,
      json ?? '(empty body)',
    );
    throw toBlogApiError(
      extractMessage(json, `Blog engagement request failed (${response.status})`),
      response.status,
      typeof record?.error_code === 'string' ? record.error_code : undefined,
    );
  }

  const record = asRecord(json);
  const envelopeStatus = Number(record?.status_code);
  if (
    record?.success === false ||
    (Number.isFinite(envelopeStatus) && envelopeStatus >= 400)
  ) {
    throw toBlogApiError(
      extractMessage(
        json,
        `Blog engagement request failed (${envelopeStatus || response.status})`,
      ),
      Number.isFinite(envelopeStatus) && envelopeStatus >= 400
        ? envelopeStatus
        : 400,
      typeof record?.error_code === 'string' ? record.error_code : undefined,
    );
  }

  return json;
}

export async function fetchBlogEngagement(
  id: string | number,
  options?: { token?: string },
): Promise<BlogEngagement> {
  const blogId = cleanBlogId(id);
  const json = await blogEngagementRequest({
    path: BLOG_MODERATION_REST.fetchBlogEngagement,
    body: { blog_ids: [blogId], blog_id: blogId },
    token: options?.token,
    authOptional: true,
  });
  return normalizeBlogEngagement(json, blogId);
}

/** Batch fetch — WP API expects `{ blog_ids: [501, 502] }`. */
export async function fetchBlogEngagementBatch(
  ids: number[],
  options?: { token?: string },
): Promise<Map<number, BlogEngagement>> {
  const blogIds = [
    ...new Set(
      ids.filter((id) => Number.isFinite(id) && id >= 1).map((id) => Math.trunc(id)),
    ),
  ];
  if (blogIds.length === 0) return new Map();

  if (blogIds.length === 1) {
    const engagement = await fetchBlogEngagement(blogIds[0]!, options);
    return new Map([[blogIds[0]!, engagement]]);
  }

  const json = await blogEngagementRequest({
    path: BLOG_MODERATION_REST.fetchBlogEngagement,
    body: { blog_ids: blogIds },
    token: options?.token,
    authOptional: true,
  });

  const map = new Map<number, BlogEngagement>();
  for (const blogId of blogIds) {
    map.set(blogId, normalizeBlogEngagement(json, blogId));
  }
  return map;
}



export async function addBlogLike(
  id: string | number,
  options?: { token?: string },
): Promise<BlogLikeMutation> {
  const blogId = cleanBlogId(id);
  const json = await blogEngagementRequest({
    path: BLOG_MODERATION_REST.addBlogLike,
    body: { blog_id: blogId },
    token: options?.token,
  });
  return normalizeBlogLikeMutation(json, blogId, true);
}

export async function removeBlogLike(
  id: string | number,
  options?: { token?: string },
): Promise<BlogLikeMutation> {
  const blogId = cleanBlogId(id);
  const json = await blogEngagementRequest({
    path: BLOG_MODERATION_REST.removeBlogLike,
    body: { blog_id: blogId },
    token: options?.token,
  });
  return normalizeBlogLikeMutation(json, blogId, false);
}

export async function recordBlogView(
  id: string | number,
  options?: { token?: string },
): Promise<BlogViewRecord> {
  const blogId = cleanBlogId(id);
  const json = await blogEngagementRequest({
    path: BLOG_MODERATION_REST.recordBlogView,
    body: { blog_id: blogId },
    token: options?.token,
    authOptional: true,
  });
  const engagement = normalizeBlogEngagement(json, blogId);
  const result: BlogViewRecord = { blog_id: engagement.blog_id };
  if (engagement.view_count !== undefined) {
    result.view_count = engagement.view_count;
  }
  return result;
}

