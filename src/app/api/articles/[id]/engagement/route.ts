import { NextResponse } from 'next/server';

import { getArticleEngagement } from '@/lib/api/articles';
import {
  readPortalToken,
  toArticlesProxyError,
} from '@/lib/api/articles-engagement-proxy';

type RouteParams = { params: Promise<{ id: string }> };

/** GET /api/articles/:id/engagement — same-origin proxy (Bearer optional). */
export async function GET(_request: Request, { params }: RouteParams) {
  const { id } = await params;
  const token = await readPortalToken();

  try {
    const data = await getArticleEngagement(id, { token });
    return NextResponse.json(data);
  } catch (error) {
    return toArticlesProxyError(error);
  }
}
