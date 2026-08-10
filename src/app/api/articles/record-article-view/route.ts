import { NextResponse } from 'next/server';

import { recordArticleView } from '@/lib/api/articles';
import {
  readArticleIdFromBody,
  readPortalToken,
  toArticlesProxyError,
} from '@/lib/api/articles-engagement-proxy';

/** POST /api/articles/record-article-view — same-origin proxy (Bearer optional). */
export async function POST(request: Request) {
  const token = await readPortalToken();

  try {
    const articleId = await readArticleIdFromBody(request);
    const data = await recordArticleView(articleId, { token });
    return NextResponse.json(data, { status: 201 });
  } catch (error) {
    return toArticlesProxyError(error);
  }
}
