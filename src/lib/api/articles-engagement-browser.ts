/**
 * Browser-safe articles engagement client.
 * Calls same-origin Next.js proxies so upstream `Cross-Origin-Resource-Policy: same-origin`
 * does not block likes/views from localhost / the Success Stories app origin.
 */
import { withAppBasePath } from '@/constants/constants';
import type {
  ArticleEngagement,
  ArticlesApiError,
  ArticleViewRecord,
} from '@/types/articles';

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

async function engagementFetch<T>(
  path: string,
  init: RequestInit,
): Promise<T> {
  const response = await fetch(withAppBasePath(path), {
    ...init,
    credentials: 'same-origin',
    headers: {
      Accept: 'application/json',
      ...(init.headers ?? {}),
    },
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
): Promise<ArticleEngagement | unknown> {
  return engagementFetch(`/api/articles/${encodeURIComponent(String(id))}/like`, {
    method: 'POST',
  });
}

export async function unlikeArticleBrowser(
  id: string | number,
): Promise<ArticleEngagement | unknown> {
  return engagementFetch(`/api/articles/${encodeURIComponent(String(id))}/like`, {
    method: 'DELETE',
  });
}

export async function recordArticleViewBrowser(
  id: string | number,
): Promise<ArticleViewRecord> {
  return engagementFetch(`/api/articles/${encodeURIComponent(String(id))}/view`, {
    method: 'POST',
  });
}

export async function getArticleEngagementBrowser(
  id: string | number,
): Promise<ArticleEngagement> {
  return engagementFetch(
    `/api/articles/${encodeURIComponent(String(id))}/engagement`,
    { method: 'GET' },
  );
}
