/**
 * Browser blog engagement — same-origin Next.js proxies.
 * Avoids upstream `Cross-Origin-Resource-Policy: same-origin` blocking direct WP calls.
 */
import { withAppBasePath } from '@/constants/constants';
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

function toBlogIdPayload(id: string | number): {
  blog_id: number;
  blog_ids: number[];
} {
  const cleanId = String(id).split('?')[0]?.split('#')[0]?.trim() ?? '';
  const blogId = Number(cleanId);
  if (!Number.isFinite(blogId) || blogId < 1) {
    throw toClientError('Blog id is missing or invalid.', 400);
  }
  const numericId = Math.trunc(blogId);
  return { blog_id: numericId, blog_ids: [numericId] };
}

async function engagementFetch<T>(
  path: string,
  body: { blog_id: number; blog_ids?: number[] },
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
  return engagementFetch(
    '/api/blogs/fetch-blog-engagement',
    toBlogIdPayload(id),
  );
}
