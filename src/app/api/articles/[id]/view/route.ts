import { NextResponse } from 'next/server';

import { recordArticleView } from '@/lib/api/articles';
import {
  readPortalToken,
  toArticlesProxyError,
} from '@/lib/api/articles-engagement-proxy';

type RouteParams = { params: Promise<{ id: string }> };

/** POST /api/articles/:id/view — same-origin proxy (Bearer optional). */
export async function POST(_request: Request, { params }: RouteParams) {
  const { id } = await params;
  const token = await readPortalToken();

  try {
    const data = await recordArticleView(id, { token });
    return NextResponse.json(data, { status: 201 });
  } catch (error) {
    return toArticlesProxyError(error);
  }
}
