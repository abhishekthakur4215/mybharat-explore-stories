import { NextResponse } from 'next/server';

import { fetchBlogByIdFromSearchApi } from '@/lib/api/search-content';

function readBlogId(value: unknown): number | null {
  const blogId = Number(value);
  if (!Number.isFinite(blogId) || blogId < 1) return null;
  return Math.trunc(blogId);
}

/** POST /api/blogs/fetch-blog-detail — browser-visible detail fetch proxy. */
export async function POST(request: Request) {
  let body: unknown = null;

  try {
    body = await request.json();
  } catch {
    body = null;
  }

  const record =
    body && typeof body === 'object' && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : null;
  const blogId = readBlogId(record?.blog_id ?? record?.id);

  if (!blogId) {
    return NextResponse.json(
      { message: 'Blog id is missing or invalid.' },
      { status: 400 },
    );
  }

  const blog = await fetchBlogByIdFromSearchApi(blogId);
  if (!blog) {
    return NextResponse.json({ message: 'Blog not found.' }, { status: 404 });
  }

  return NextResponse.json({ blog });
}
