/**
 * Client-only blog engagement — calls WordPress directly via NEXT_PUBLIC_WP_BLOG_API_BASE_URL.
 * Do not use from server components or API routes.
 */
import {
  BLOG_MODERATION_REST,
  BLOG_WP_API_TOKEN,
} from '@/lib/api/blog-moderation';
import { normalizeBlogEngagement } from '@/lib/api/blog-engagement-normalize';
import { authHeadersFromToken, readAuthToken } from '@/lib/auth-token';
import { BLOG_WP_API_ENV_HINT, resolveBlogWpApiBase } from '@/lib/env';
import type {
  BlogApiError,
  BlogEngagement,
  BlogLikeMutation,
  BlogViewRecord,
} from '@/types/blog';

function clientBlogWpBase(): string {
  return resolveBlogWpApiBase();
}

function toClientError(
  message: string,
  status: number,
  errorCode?: string,
): BlogApiError {
  return Object.assign(new Error(message), {
    status,
    error_code: errorCode,
  });
}

function cleanBlogId(id: string | number): number {
  const cleanId = String(id).split('?')[0]?.split('#')[0]?.trim() ?? '';
  const blogId = Number(cleanId);
  if (!Number.isFinite(blogId) || blogId < 1) {
    throw toClientError('Blog id is missing or invalid.', 400);
  }
  return Math.trunc(blogId);
}

function toBlogIdPayload(id: string | number): {
  blog_id: number;
  blog_ids: number[];
} {
  const numericId = cleanBlogId(id);
  return { blog_id: numericId, blog_ids: [numericId] };
}

function toBlogIdsPayload(ids: number[]): { blog_ids: number[] } {
  const blogIds = [
    ...new Set(
      ids.filter((id) => Number.isFinite(id) && id >= 1).map((id) => Math.trunc(id)),
    ),
  ];
  if (blogIds.length === 0) {
    throw toClientError('Blog id is missing or invalid.', 400);
  }
  return { blog_ids: blogIds };
}

async function wpEngagementFetch<T>(
  path: string,
  body: Record<string, unknown>,
  options?: { authOptional?: boolean },
): Promise<T> {
  const base = clientBlogWpBase();
  if (!base) {
    throw toClientError(`${BLOG_WP_API_ENV_HINT} is not configured.`, 503);
  }

  const token = readAuthToken(undefined, BLOG_WP_API_TOKEN);
  if (!token && !options?.authOptional) {
    throw toClientError('Sign in required to like this story.', 401);
  }

  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  };
  if (token) {
    Object.assign(headers, authHeadersFromToken(token));
  }

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const response = await fetch(`${base}${normalizedPath}`, {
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
        : `Blog engagement request failed (${response.status})`,
      response.status,
      typeof record?.error_code === 'string' ? record.error_code : undefined,
    );
  }

  return json as T;
}

function readBlogIdFromRecord(item: unknown): number {
  const record =
    item && typeof item === 'object'
      ? (item as Record<string, unknown>)
      : null;
  const id = Number(record?.blog_id ?? record?.id);
  return Number.isFinite(id) && id >= 1 ? Math.trunc(id) : 0;
}

function asNormalizedEngagement(item: unknown): BlogEngagement | null {
  const record =
    item && typeof item === 'object'
      ? (item as Record<string, unknown>)
      : null;
  if (!record) return null;

  const blogId = readBlogIdFromRecord(record);
  if (blogId < 1) return null;

  if (
    typeof record.view_count === 'number' &&
    typeof record.like_count === 'number'
  ) {
    return {
      blog_id: blogId,
      view_count: Math.max(0, Math.trunc(record.view_count)),
      like_count: Math.max(0, Math.trunc(record.like_count)),
      liked_by_me: Boolean(record.liked_by_me),
    };
  }

  return normalizeBlogEngagement(item, blogId);
}

function parseBatchEngagementResponse(
  json: unknown,
  blogIds: number[],
): Map<number, BlogEngagement> {
  const record =
    json && typeof json === 'object'
      ? (json as Record<string, unknown>)
      : null;
  const items = record?.items;
  if (Array.isArray(items) && items.length > 0) {
    const map = new Map<number, BlogEngagement>();
    for (const item of items) {
      const engagement = asNormalizedEngagement(item);
      if (engagement) {
        map.set(engagement.blog_id, engagement);
      }
    }
    for (const blogId of blogIds) {
      if (!map.has(blogId)) {
        const engagement = asNormalizedEngagement(
          normalizeBlogEngagement(json, blogId),
        );
        if (engagement) map.set(blogId, engagement);
      }
    }
    return map;
  }

  const map = new Map<number, BlogEngagement>();
  for (const blogId of blogIds) {
    const engagement = asNormalizedEngagement(
      normalizeBlogEngagement(json, blogId),
    );
    if (engagement) map.set(blogId, engagement);
  }
  return map;
}

export async function addBlogLikeBrowser(
  id: string | number,
): Promise<BlogLikeMutation> {
  const blogId = cleanBlogId(id);
  const json = await wpEngagementFetch<unknown>(
    BLOG_MODERATION_REST.addBlogLike,
    { blog_id: blogId },
  );
  const engagement = normalizeBlogEngagement(json, blogId);
  return {
    blog_id: engagement.blog_id,
    liked_by_me: true,
    like_count: engagement.like_count,
    view_count: engagement.view_count,
  };
}

export async function removeBlogLikeBrowser(
  id: string | number,
): Promise<BlogLikeMutation> {
  const blogId = cleanBlogId(id);
  const json = await wpEngagementFetch<unknown>(
    BLOG_MODERATION_REST.removeBlogLike,
    { blog_id: blogId },
  );
  const engagement = normalizeBlogEngagement(json, blogId);
  return {
    blog_id: engagement.blog_id,
    liked_by_me: false,
    like_count: engagement.like_count,
    view_count: engagement.view_count,
  };
}

export async function recordBlogViewBrowser(
  id: string | number,
): Promise<BlogViewRecord> {
  const blogId = cleanBlogId(id);
  const json = await wpEngagementFetch<unknown>(
    BLOG_MODERATION_REST.recordBlogView,
    { blog_id: blogId },
    { authOptional: true },
  );
  const engagement = normalizeBlogEngagement(json, blogId);
  return {
    blog_id: engagement.blog_id,
    view_count: engagement.view_count,
  };
}

export async function getBlogEngagementBrowser(
  id: string | number,
): Promise<BlogEngagement> {
  const blogId = cleanBlogId(id);
  const json = await wpEngagementFetch<unknown>(
    BLOG_MODERATION_REST.fetchBlogEngagement,
    toBlogIdPayload(blogId),
    { authOptional: true },
  );
  return asNormalizedEngagement(json) ?? normalizeBlogEngagement(json, blogId);
}

export async function getBlogEngagementBatchBrowser(
  ids: number[],
): Promise<Map<number, BlogEngagement>> {
  const blogIds = [
    ...new Set(
      ids.filter((id) => Number.isFinite(id) && id >= 1).map((id) => Math.trunc(id)),
    ),
  ];
  if (blogIds.length === 0) return new Map();
  if (blogIds.length === 1) {
    const engagement = await getBlogEngagementBrowser(blogIds[0]!);
    return new Map([[blogIds[0]!, engagement]]);
  }

  const json = await wpEngagementFetch<unknown>(
    BLOG_MODERATION_REST.fetchBlogEngagement,
    toBlogIdsPayload(blogIds),
    { authOptional: true },
  );
  return parseBatchEngagementResponse(json, blogIds);
}
