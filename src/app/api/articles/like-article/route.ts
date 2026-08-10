import { NextResponse } from 'next/server';

import { likeArticle } from '@/lib/api/articles';
import {
  readArticleIdFromBody,
  readPortalToken,
  toArticlesProxyError,
} from '@/lib/api/articles-engagement-proxy';

/** POST /api/articles/like-article — same-origin proxy (avoids browser CORP). */
export async function POST(request: Request) {
  const token = await readPortalToken();
  if (!token) {
    return NextResponse.json(
      { message: 'Sign in required to like this story.' },
      { status: 401 },
    );
  }

  try {
    const articleId = await readArticleIdFromBody(request);
    const data = await likeArticle(articleId, { token });
    return NextResponse.json(data ?? { liked_by_me: true }, { status: 201 });
  } catch (error) {
    return toArticlesProxyError(error);
  }
}
