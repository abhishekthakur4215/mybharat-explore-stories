import { NextResponse } from 'next/server';

import { readPortalToken } from '@/lib/api/articles-engagement-proxy';
import type { BlogApiError } from '@/types/blog';

export { readPortalToken };

export async function readBlogIdFromBody(request: Request): Promise<number> {
  let json: unknown = null;
  try {
    json = await request.json();
  } catch {
    json = null;
  }

  const record =
    json && typeof json === 'object'
      ? (json as Record<string, unknown>)
      : null;
  const fromId = Number(record?.blog_id);
  if (Number.isFinite(fromId) && fromId >= 1) {
    return Math.trunc(fromId);
  }

  const ids = record?.blog_ids;
  const firstId = Array.isArray(ids) ? Number(ids[0]) : Number.NaN;
  if (Number.isFinite(firstId) && firstId >= 1) {
    return Math.trunc(firstId);
  }

  throw Object.assign(new Error('Blog id is missing or invalid.'), {
    status: 400,
  });
}

export function toBlogProxyError(error: unknown): NextResponse {
  const err = error as BlogApiError;
  const status =
    typeof err?.status === 'number' && err.status >= 400 && err.status < 600
      ? err.status
      : 500;
  return NextResponse.json(
    {
      message: err?.message || 'Blog engagement request failed.',
      error_code: err?.error_code,
      errors: err?.errors,
    },
    { status },
  );
}
