import { NextResponse } from 'next/server';

import { getArticleEngagement } from '@/lib/api/articles';
import {
  readArticleIdFromBody,
  readPortalToken,
  toArticlesProxyError,
} from '@/lib/api/articles-engagement-proxy';

/** POST /api/articles/fetch-article-engagement — same-origin proxy (Bearer optional). */
export async function POST(request: Request) {
  const token = await readPortalToken();

  try {
    const articleId = await readArticleIdFromBody(request);
    const data = await getArticleEngagement(articleId, { token });
    return NextResponse.json(data);
  } catch (error) {
    return toArticlesProxyError(error);
  }
}
