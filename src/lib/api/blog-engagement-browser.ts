/**
 * Browser blog engagement — same-origin Next.js proxies.
 * Avoids upstream `Cross-Origin-Resource-Policy: same-origin` blocking direct WP calls.
 */
import { withAppBasePath } from '@/constants/constants';
import { normalizeBlogEngagement } from '@/lib/api/blog-engagement';
import type {
  BlogApiError,
  BlogEngagement,
  BlogLikeMutation,
  BlogViewRecord,
} from '@/types/blog';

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

async function engagementFetch<T>(
  path: string,
  body: { blog_id?: number; blog_ids?: number[] },
): Promise<T> {
  const response = await fetch(withAppBasePath(path), {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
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
  return engagementFetch('/api/blogs/add-blog-like', toBlogIdPayload(id));
}

export async function removeBlogLikeBrowser(
  id: string | number,
): Promise<BlogLikeMutation> {
  return engagementFetch('/api/blogs/remove-blog-like', toBlogIdPayload(id));
}

export async function recordBlogViewBrowser(
  id: string | number,
): Promise<BlogViewRecord> {
  return engagementFetch('/api/blogs/record-blog-view', toBlogIdPayload(id));
}

export async function getBlogEngagementBrowser(
  id: string | number,
): Promise<BlogEngagement> {
  const blogId = cleanBlogId(id);
  const json = await engagementFetch<unknown>(
    '/api/blogs/fetch-blog-engagement',
    toBlogIdPayload(blogId),
  );
  return asNormalizedEngagement(json) ?? normalizeBlogEngagement(json, blogId);
}

/** Batch fetch for admin tables — matches WP `{ blog_ids: [501, 502] }`. */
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

  const json = await engagementFetch<unknown>(
    '/api/blogs/fetch-blog-engagement',
    toBlogIdsPayload(blogIds),
  );
  return parseBatchEngagementResponse(json, blogIds);
}
