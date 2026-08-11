import { NextResponse } from 'next/server';

import { removeBlogLike } from '@/lib/api/blog-engagement';
import {
  readBlogIdFromBody,
  readPortalToken,
  toBlogProxyError,
} from '@/lib/api/blog-engagement-proxy';

/** POST /api/blogs/remove-blog-like — same-origin proxy (avoids browser CORP). */
export async function POST(request: Request) {
  const token = await readPortalToken();
  if (!token) {
    return NextResponse.json(
      { message: 'Sign in required to unlike this story.' },
      { status: 401 },
    );
  }

  try {
    const blogId = await readBlogIdFromBody(request);
    const data = await removeBlogLike(blogId, { token });
    return NextResponse.json(data ?? { liked_by_me: false });
  } catch (error) {
    return toBlogProxyError(error);
  }
}
