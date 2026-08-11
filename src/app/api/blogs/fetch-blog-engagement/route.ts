import { NextResponse } from 'next/server';

import { fetchBlogEngagement } from '@/lib/api/blog-engagement';
import {
  readBlogIdFromBody,
  readPortalToken,
  toBlogProxyError,
} from '@/lib/api/blog-engagement-proxy';

/** POST /api/blogs/fetch-blog-engagement — same-origin proxy (Bearer optional). */
export async function POST(request: Request) {
  const token = await readPortalToken();

  try {
    const blogId = await readBlogIdFromBody(request);
    const data = await fetchBlogEngagement(blogId, { token });
    return NextResponse.json(data);
  } catch (error) {
    return toBlogProxyError(error);
  }
}
