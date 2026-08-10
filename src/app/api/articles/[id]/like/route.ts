import { NextResponse } from 'next/server';

import { likeArticle, unlikeArticle } from '@/lib/api/articles';
import {
  readPortalToken,
  toArticlesProxyError,
} from '@/lib/api/articles-engagement-proxy';

type RouteParams = { params: Promise<{ id: string }> };

/** POST /api/articles/:id/like — same-origin proxy (avoids browser CORP on upstream). */
export async function POST(_request: Request, { params }: RouteParams) {
  const { id } = await params;
  const token = await readPortalToken();
  if (!token) {
    return NextResponse.json(
      { message: 'Sign in required to like this story.' },
      { status: 401 },
    );
  }

  try {
    const data = await likeArticle(id, { token });
    return NextResponse.json(data ?? { liked_by_me: true });
  } catch (error) {
    return toArticlesProxyError(error);
  }
}

/** DELETE /api/articles/:id/like */
export async function DELETE(_request: Request, { params }: RouteParams) {
  const { id } = await params;
  const token = await readPortalToken();
  if (!token) {
    return NextResponse.json(
      { message: 'Sign in required to unlike this story.' },
      { status: 401 },
    );
  }

  try {
    const data = await unlikeArticle(id, { token });
    return NextResponse.json(data ?? { liked_by_me: false });
  } catch (error) {
    return toArticlesProxyError(error);
  }
}
