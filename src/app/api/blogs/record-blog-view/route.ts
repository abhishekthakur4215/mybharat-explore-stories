import { NextResponse } from 'next/server';

import { recordBlogView } from '@/lib/api/blog-engagement';
import {
  readBlogIdFromBody,
  readPortalToken,
  toBlogProxyError,
} from '@/lib/api/blog-engagement-proxy';

/** POST /api/blogs/record-blog-view — same-origin proxy (Bearer optional). */
export async function POST(request: Request) {
  const token = await readPortalToken();

  try {
    const blogId = await readBlogIdFromBody(request);
    const data = await recordBlogView(blogId, { token });
    return NextResponse.json(data, { status: 201 });
  } catch (error) {
    return toBlogProxyError(error);
  }
}
