import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';

import type { ArticlesApiError } from '@/types/articles';

export async function readPortalToken(): Promise<string | undefined> {
  try {
    const store = await cookies();
    return store.get('token')?.value?.trim() || undefined;
  } catch {
    return undefined;
  }
}

export async function readArticleIdFromBody(request: Request): Promise<number> {
  let json: unknown = null;
  try {
    json = await request.json();
  } catch {
    json = null;
  }

  const raw =
    json && typeof json === 'object'
      ? (json as Record<string, unknown>).article_id
      : undefined;
  const articleId = Number(raw);
  if (!Number.isFinite(articleId) || articleId < 1) {
    throw Object.assign(new Error('Article id is missing or invalid.'), {
      status: 400,
    });
  }
  return Math.trunc(articleId);
}

export function toArticlesProxyError(error: unknown): NextResponse {
  const err = error as ArticlesApiError;
  const status =
    typeof err?.status === 'number' && err.status >= 400 && err.status < 600
      ? err.status
      : 500;
  return NextResponse.json(
    {
      message: err?.message || 'Articles engagement request failed.',
      error_code: err?.error_code,
      errors: err?.errors,
    },
    { status },
  );
}
