import {
  PODCAST_AJAX_ACTIONS,
  PODCAST_REST,
  resolvePodcastApiBase,
} from '@/lib/api/podcast-config';

/**
 * WordPress serves CORS headers on `/wp-json` but not on `/wp-admin/admin-ajax.php`,
 * so the browser cannot call the podcast AJAX actions directly. Forward them from
 * the Next server instead.
 */
const ALLOWED_ACTIONS = new Set<string>(Object.values(PODCAST_AJAX_ACTIONS));

export async function POST(request: Request): Promise<Response> {
  const body = await request.text();
  const action = new URLSearchParams(body).get('action') ?? '';

  if (!ALLOWED_ACTIONS.has(action)) {
    return new Response(`Unsupported podcast AJAX action: ${action}`, {
      status: 400,
    });
  }

  let upstream: Response;
  try {
    upstream = await fetch(
      `${resolvePodcastApiBase()}${PODCAST_REST.loadMoreAjax}`,
      {
        method: 'POST',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: request.headers.get('accept') ?? 'text/html,*/*',
        },
        body,
      },
    );
  } catch (error) {
    return new Response(
      error instanceof Error ? error.message : 'Podcast AJAX upstream failed',
      { status: 502 },
    );
  }

  return new Response(await upstream.text(), {
    status: upstream.status,
    headers: {
      'Content-Type':
        upstream.headers.get('content-type') ?? 'text/html; charset=UTF-8',
      'Cache-Control': 'no-store',
    },
  });
}
