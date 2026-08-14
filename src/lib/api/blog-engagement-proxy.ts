import { NextResponse } from 'next/server';

import { readPortalToken } from '@/lib/api/articles-engagement-proxy';
import type { BlogApiError } from '@/types/blog';

export { readPortalToken };

export async function readBlogIdsFromBody(request: Request): Promise<number[]> {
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
  const ids: number[] = [];

  if (Array.isArray(record?.blog_ids)) {
    for (const raw of record.blog_ids) {
      const id = Number(raw);
      if (Number.isFinite(id) && id >= 1) ids.push(Math.trunc(id));
    }
  }

  if (ids.length === 0) {
    const fromId = Number(record?.blog_id);
    if (Number.isFinite(fromId) && fromId >= 1) {
      ids.push(Math.trunc(fromId));
    }
  }

  const unique = [...new Set(ids)];
  if (unique.length === 0) {
    throw Object.assign(new Error('Blog id is missing or invalid.'), {
      status: 400,
    });
  }

  return unique;
}

export async function readBlogIdFromBody(request: Request): Promise<number> {
  const ids = await readBlogIdsFromBody(request);
  return ids[0]!;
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
