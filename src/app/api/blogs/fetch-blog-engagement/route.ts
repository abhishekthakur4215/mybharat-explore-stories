import { NextResponse } from 'next/server';

import {
  fetchBlogEngagement,
  fetchBlogEngagementBatch,
} from '@/lib/api/blog-engagement';
import {
  readBlogIdsFromBody,
  readPortalToken,
  toBlogProxyError,
} from '@/lib/api/blog-engagement-proxy';

/** POST /api/blogs/fetch-blog-engagement — same-origin proxy (Bearer optional). */
export async function POST(request: Request) {
  const token = await readPortalToken();

  try {
    const blogIds = await readBlogIdsFromBody(request);
    if (blogIds.length === 1) {
      const data = await fetchBlogEngagement(blogIds[0]!, { token });
      return NextResponse.json(data);
    }

    const batch = await fetchBlogEngagementBatch(blogIds, { token });
    return NextResponse.json({
      items: blogIds
        .map((id) => batch.get(id))
        .filter((item): item is NonNullable<typeof item> => item != null),
    });
  } catch (error) {
    return toBlogProxyError(error);
  }
}
