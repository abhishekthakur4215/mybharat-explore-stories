import {
  fetchPublicAjaxCatalog,
  slicePublicPodcastCatalog,
} from '@/lib/api/podcast-ajax-catalog';
import {
  buildPodcastRestUrl,
  PODCAST_REST,
  toPodcastApiStatusWire,
  type PodcastModerationStatusCode,
} from '@/lib/api/podcast-config';

type PodcastListRequestBody = {
  page?: number;
  offset?: number;
  /** Same as article/blog ELK list payload. */
  limit?: number;
  /** WP string alias, or UI integer 0–4 (converted before upstream). */
  status?: number | string;
};

/**
 * My Stories list proxy — browser POST `{ page, limit }` (article/blog ELK parity);
 * `offset` still accepted as the page size. Forwards to WordPress GET `list-podcasts?page=&limit=`.
 */
export async function POST(request: Request): Promise<Response> {
  let body: PodcastListRequestBody | null = null;
  try {
    body = (await request.json()) as PodcastListRequestBody;
  } catch {
    body = null;
  }

  const page = Math.max(1, Math.floor(Number(body?.page ?? 1)));
  const limit = Math.max(
    1,
    Math.min(100, Math.floor(Number(body?.limit ?? body?.offset ?? 10))),
  );

  const query: Record<string, string | number | undefined> = {
    page,
    limit,
  };
  if (body?.status !== undefined && body?.status !== null && body.status !== '') {
    const raw = body.status;
    if (typeof raw === 'number' && Number.isFinite(raw)) {
      query.status = toPodcastApiStatusWire(raw as PodcastModerationStatusCode);
    } else {
      const asNum = Number(raw);
      if (Number.isFinite(asNum) && String(raw).trim() === String(asNum)) {
        query.status = toPodcastApiStatusWire(
          asNum as PodcastModerationStatusCode,
        );
      } else {
        query.status = String(raw).trim().toLowerCase();
      }
    }
  }

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  const token = request.headers.get('token');
  const authorization = request.headers.get('authorization');
  if (token?.trim()) headers.token = token.trim();
  if (authorization?.trim()) headers.Authorization = authorization.trim();

  let upstream: Response;
  try {
    upstream = await fetch(
      buildPodcastRestUrl(PODCAST_REST.listPodcasts, query),
      {
        method: 'GET',
        cache: 'no-store',
        headers,
      },
    );
  } catch (error) {
    return Response.json(
      {
        message:
          error instanceof Error
            ? error.message
            : 'Podcast list upstream failed',
      },
      { status: 502 },
    );
  }

  const hasAuth = Boolean(token?.trim() || authorization?.trim());
  const payload = await upstream.text();

  // Public Journeys POSTs `{ page, limit }` with no token. WP list-podcasts
  // requires auth, so convert the public AJAX catalog to the same JSON shape.
  if (
    !hasAuth &&
    (upstream.status === 401 || upstream.status === 403)
  ) {
    const catalog = await fetchPublicAjaxCatalog();
    return Response.json(slicePublicPodcastCatalog(catalog, page, limit), {
      headers: { 'Cache-Control': 'no-store' },
    });
  }

  return new Response(payload, {
    status: upstream.status,
    headers: {
      'Content-Type':
        upstream.headers.get('content-type') ?? 'application/json',
      'Cache-Control': 'no-store',
    },
  });
}
