/**
 * Browser-safe articles engagement client.
 * Calls same-origin Next.js proxies so upstream `Cross-Origin-Resource-Policy: same-origin`
 * does not block likes/views from localhost / the Success Stories app origin.
 */
import { withAppBasePath } from '@/constants/constants';
import type {
  ArticleEngagement,
  ArticleLikeMutation,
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

function toArticleIdPayload(id: string | number): { article_id: number } {
  const articleId = Number(String(id).split('?')[0]?.split('#')[0]?.trim());
  if (!Number.isFinite(articleId) || articleId < 1) {
    throw toClientError('Article id is missing or invalid.', 400);
  }
  return { article_id: Math.trunc(articleId) };
}

async function engagementFetch<T>(
  path: string,
  body: { article_id: number },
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
  return engagementFetch('/api/articles/like-article', toArticleIdPayload(id));
}

export async function unlikeArticleBrowser(
  id: string | number,
): Promise<ArticleLikeMutation> {
  return engagementFetch(
    '/api/articles/unlike-article',
    toArticleIdPayload(id),
  );
}

export async function recordArticleViewBrowser(
  id: string | number,
): Promise<ArticleViewRecord> {
  return engagementFetch(
    '/api/articles/record-article-view',
    toArticleIdPayload(id),
  );
}

export async function getArticleEngagementBrowser(
  id: string | number,
): Promise<ArticleEngagement> {
  return engagementFetch(
    '/api/articles/fetch-article-engagement',
    toArticleIdPayload(id),
  );
}
