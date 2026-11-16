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
  statuses?: Array<number | string>;
  category_name?: string;
  category_names?: string[];
  from_date?: string;
  to_date?: string;
  author_name?: string;
  author_user_mbp_id?: string;
  author_state?: string | string[];
  author_district?: string | string[];
  title?: string;
};

function appendQueryString(
  query: Record<string, string | number | undefined>,
  key: string,
  value: string | undefined,
): void {
  const trimmed = value?.trim();
  if (trimmed) query[key] = trimmed;
}

function appendFilterQuery(
  query: Record<string, string | number | undefined>,
  key: string,
  value: string | string[] | undefined,
): void {
  if (Array.isArray(value)) {
    const joined = value
      .map((item) => item.trim())
      .filter(Boolean)
      .join(',');
    if (joined) query[key] = joined;
    return;
  }
  appendQueryString(query, key, value);
}

function wireStatus(raw: number | string): string {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return String(toPodcastApiStatusWire(raw as PodcastModerationStatusCode));
  }
  const asNum = Number(raw);
  if (Number.isFinite(asNum) && String(raw).trim() === String(asNum)) {
    return String(
      toPodcastApiStatusWire(asNum as PodcastModerationStatusCode),
    );
  }
  return String(raw).trim().toLowerCase();
}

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

  if (
    body?.status !== undefined &&
    body?.status !== null &&
    body.status !== ''
  ) {
    query.status = wireStatus(body.status);
  } else if (body?.statuses && body.statuses.length > 0) {
    query.status = body.statuses.map((item) => wireStatus(item)).join(',');
  }

  if (body?.category_names && body.category_names.length > 1) {
    query.category_name = body.category_names.join(',');
  } else {
    appendQueryString(
      query,
      'category_name',
      body?.category_name ?? body?.category_names?.[0],
    );
  }
  appendQueryString(query, 'from_date', body?.from_date);
  appendQueryString(query, 'to_date', body?.to_date);
  appendFilterQuery(query, 'author_name', body?.author_name);
  appendFilterQuery(query, 'author_user_mbp_id', body?.author_user_mbp_id);
  appendFilterQuery(query, 'author_state', body?.author_state);
  appendFilterQuery(query, 'author_district', body?.author_district);
  appendFilterQuery(query, 'title', body?.title);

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
