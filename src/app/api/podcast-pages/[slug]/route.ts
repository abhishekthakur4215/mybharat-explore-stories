import {
  resolvePodcastPagesBases,
} from '@/lib/api/podcast-config';

type RouteContext = {
  params: Promise<{ slug: string }>;
};

/**
 * Browser cannot reliably CORS-fetch Yuva `/pages/podcasts/{slug}` HTML
 * (guest/interviewer blocks). Proxy from the Next server instead.
 */
export async function GET(
  _request: Request,
  context: RouteContext,
): Promise<Response> {
  const { slug: rawSlug } = await context.params;
  const slug = decodeURIComponent(rawSlug || '').trim();
  if (!slug || !/^[a-z0-9][a-z0-9-]{0,200}$/i.test(slug)) {
    return new Response('Invalid podcast slug', { status: 400 });
  }

  const bases = resolvePodcastPagesBases();
  for (const base of bases) {
    const url = `${base}/pages/podcasts/${encodeURIComponent(slug)}`;
    try {
      const upstream = await fetch(url, {
        cache: 'no-store',
        headers: { Accept: 'text/html,*/*' },
      });
      if (!upstream.ok) continue;
      const html = await upstream.text();
      if (html.length < 1000) continue;
      return new Response(html, {
        status: 200,
        headers: {
          'Content-Type':
            upstream.headers.get('content-type') ?? 'text/html; charset=UTF-8',
          'Cache-Control': 'no-store',
        },
      });
    } catch {
      // try next base
    }
  }

  return new Response('Podcast page HTML not found', { status: 404 });
}
