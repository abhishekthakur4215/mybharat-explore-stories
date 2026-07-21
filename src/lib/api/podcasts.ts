import {
  PODCAST_API_BASE,
  PODCAST_API_TOKEN,
  PODCAST_LISTING_URL,
  PODCAST_REVALIDATE_SECONDS,
  PODCAST_REST,
  PODCAST_SECTION_LIMIT,
  buildPodcastRestUrl,
  isPodcastApiConfigured,
} from '@/lib/api/podcast-config';
import {
  mapPodcastItemToDetailContent,
  mapPodcastItemToEpisode,
  mapPodcastItemsToEpisodes,
  resolvePodcastId,
} from '@/lib/mappers/podcast-to-ui';
import { PODCAST_EPISODES, type PodcastEpisode } from '@/data/podcasts';
import { getDetailByTypeAndId, getAllDetailIds } from '@/lib/detail-content';
import type { PodcastApiItem, PodcastListingResponse } from '@/types/podcast';
import type { DetailPageContent } from '@/types/detail';

function authHeaders(): HeadersInit | undefined {
  if (!PODCAST_API_TOKEN) return undefined;
  return {
    Authorization: `Bearer ${PODCAST_API_TOKEN}`,
    token: PODCAST_API_TOKEN,
  };
}

function unwrapPodcastPayload(payload: unknown): PodcastApiItem | null {
  if (!payload || typeof payload !== 'object') return null;
  const root = payload as Record<string, unknown>;

  const candidates = [
    root,
    root.data,
    root.podcast,
    root.result,
    (root.data as Record<string, unknown> | undefined)?.podcast,
  ];

  for (const candidate of candidates) {
    if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
      continue;
    }
    const item = candidate as PodcastApiItem;
    if (resolvePodcastId(item) || item.title || item.post_title) {
      return item;
    }
  }

  return null;
}

function unwrapPodcastList(payload: unknown): PodcastApiItem[] {
  if (!payload) return [];
  if (Array.isArray(payload)) return payload as PodcastApiItem[];

  const root = payload as PodcastListingResponse;
  if (Array.isArray(root.podcasts)) return root.podcasts;
  if (Array.isArray(root.items)) return root.items;
  if (Array.isArray(root.results)) return root.results;

  if (Array.isArray(root.data)) return root.data;

  if (root.data && typeof root.data === 'object' && !Array.isArray(root.data)) {
    const nested = root.data;
    if (Array.isArray(nested.podcasts)) return nested.podcasts;
    if (Array.isArray(nested.items)) return nested.items;
  }

  return [];
}

async function fetchJson(url: string, init?: RequestInit): Promise<unknown> {
  const response = await fetch(url, {
    ...init,
    next: { revalidate: PODCAST_REVALIDATE_SECONDS },
    headers: {
      Accept: 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  if (!response.ok) {
    throw new Error(`Podcast request failed (${response.status}) for ${url}`);
  }

  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('json')) {
    throw new Error(`Podcast response was not JSON for ${url}`);
  }

  return response.json();
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, code: string) =>
      String.fromCharCode(Number(code)),
    );
}

/**
 * Parse public admin-ajax HTML cards (same source as mybharat.gov.in/pages/podcasts/).
 * Used when CDN JSON is missing and list-podcasts token is not available.
 */
export function parsePodcastAjaxHtml(html: string): PodcastApiItem[] {
  const items: PodcastApiItem[] = [];
  const seen = new Set<string>();
  const videoBySlug = new Map<string, string>();

  for (const match of html.matchAll(
    /data-vid="([^"]+)"\s+data-slug="([^"]+)"/gi,
  )) {
    videoBySlug.set(match[2], match[1]);
  }

  // Title / meta live in sibling columns from the video tile — split on titles.
  const cardChunks = html.split(/<h1 class="episode-title">/i).slice(1);
  for (const chunk of cardChunks) {
    const titleMatch = chunk.match(
      /<a[^>]*href="[^"]*\/podcasts\/([^"/]+)[^"]*"[^>]*>([\s\S]*?)<\/a>/i,
    );
    if (!titleMatch) continue;

    const slug = titleMatch[1].trim();
    const title = decodeHtmlEntities(
      titleMatch[2].replace(/<[^>]+>/g, '').trim(),
    );
    if (!slug || !title || seen.has(slug)) continue;
    seen.add(slug);

    const dateMatch = chunk.match(
      /<div class="publish-date"[^>]*>\s*([\s\S]*?)\s*<\/div>/i,
    );
    const descMatch = chunk.match(
      /<div class="publish_content"[^>]*>\s*([\s\S]*?)\s*(?:View More|<\/div>)/i,
    );
    const viewsMatch = chunk.match(
      /<div class="views"[^>]*>\s*([\d,]+)\s*Views?/i,
    );

    const youtubeId = videoBySlug.get(slug);

    items.push({
      slug,
      title,
      description: descMatch
        ? decodeHtmlEntities(descMatch[1].replace(/<[^>]+>/g, '').trim())
        : undefined,
      thumbnail: youtubeId
        ? `https://img.youtube.com/vi/${youtubeId}/sddefault.jpg`
        : undefined,
      publish_date: dateMatch
        ? decodeHtmlEntities(dateMatch[1].replace(/<[^>]+>/g, '').trim())
        : undefined,
      views: viewsMatch?.[1]?.replace(/,/g, ''),
      video_type: youtubeId ? 'youtube' : undefined,
      video_link: youtubeId
        ? `https://www.youtube.com/watch?v=${youtubeId}`
        : undefined,
    });
  }

  return items;
}

/** Optional CDN JSON listing (blogs-style), when the file is published. */
export async function fetchPodcastCdnListing(): Promise<PodcastApiItem[]> {
  if (!PODCAST_LISTING_URL) return [];
  const payload = await fetchJson(PODCAST_LISTING_URL);
  return unwrapPodcastList(payload);
}

/** Authenticated list (plugin requires token). */
export async function fetchListPodcasts(options?: {
  page?: number;
  limit?: number;
  status?: string;
}): Promise<PodcastApiItem[]> {
  const url = buildPodcastRestUrl(PODCAST_REST.listPodcasts, {
    page: options?.page ?? 1,
    limit: options?.limit ?? PODCAST_SECTION_LIMIT,
    status: options?.status ?? 'active',
  });

  const payload = await fetchJson(url, {
    headers: authHeaders(),
  });
  return unwrapPodcastList(payload);
}

/** Public AJAX listing — no token; same feed as the live podcasts page. */
export async function fetchPodcastAjaxListing(options?: {
  page?: number;
  limit?: number;
}): Promise<PodcastApiItem[]> {
  if (!PODCAST_API_BASE) return [];

  const url = `${PODCAST_API_BASE}${PODCAST_REST.loadMoreAjax}`;
  const body = new URLSearchParams({
    action: 'mybpm_load_more_podcast',
    page: String(options?.page ?? 1),
    posts_per_page: String(options?.limit ?? PODCAST_SECTION_LIMIT),
  });

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'text/html,*/*',
    },
    body,
    next: { revalidate: PODCAST_REVALIDATE_SECONDS },
  });

  if (!response.ok) {
    throw new Error(
      `Podcast AJAX listing failed (${response.status}) for ${url}`,
    );
  }

  const html = await response.text();
  return parsePodcastAjaxHtml(html);
}

export async function fetchPodcastByEncodedId(
  encodedId: string,
): Promise<PodcastApiItem | null> {
  const url = buildPodcastRestUrl(PODCAST_REST.getPodcast, {
    encoded_id: encodedId,
    podcast_id: encodedId,
    podcast_key: encodedId,
    post_id: encodedId,
  });
  const payload = await fetchJson(url);
  return unwrapPodcastPayload(payload);
}

export async function fetchPodcastBySlug(
  slug: string,
): Promise<PodcastApiItem | null> {
  const url = buildPodcastRestUrl(PODCAST_REST.getPodcastSeo, {
    podcast_id: slug,
  });
  const payload = await fetchJson(url);
  return unwrapPodcastPayload(payload);
}

/**
 * Listing priority (blogs-first, then auth API, then public AJAX):
 * 1. CDN `podcast_listing.json` (base + path, or LISTING_URL override)
 * 2. `list-podcasts` when PODCAST_API_TOKEN is set
 * 3. Public admin-ajax load-more (no token)
 */
export async function getPodcastApiItems(): Promise<PodcastApiItem[]> {
  return loadApiPodcastItems();
}

async function loadApiPodcastItems(limit = PODCAST_SECTION_LIMIT): Promise<PodcastApiItem[]> {
  try {
    const cdnItems = await fetchPodcastCdnListing();
    if (cdnItems.length) return cdnItems.slice(0, limit);
  } catch (error) {
    console.warn(
      '[podcasts] CDN listing unavailable (expected until podcast_listing.json is published):',
      error instanceof Error ? error.message : error,
    );
  }

  if (PODCAST_API_TOKEN && isPodcastApiConfigured()) {
    try {
      const apiItems = await fetchListPodcasts({
        limit,
      });
      if (apiItems.length) return apiItems;
    } catch (error) {
      console.warn(
        '[podcasts] list-podcasts failed:',
        error instanceof Error ? error.message : error,
      );
    }
  }

  if (isPodcastApiConfigured()) {
    try {
      const ajaxItems = await fetchPodcastAjaxListing({
        limit,
      });
      if (ajaxItems.length) return ajaxItems;
    } catch (error) {
      console.warn(
        '[podcasts] Public AJAX listing failed:',
        error instanceof Error ? error.message : error,
      );
    }
  }

  return [];
}

/**
 * Detail SEO / encoded endpoints only — listing alone is not enough.
 * Used to hide homepage cards whose detail API returns not-found.
 */
export async function fetchPodcastDetailItem(
  id: string,
): Promise<PodcastApiItem | null> {
  try {
    const bySlug = await fetchPodcastBySlug(id);
    if (bySlug && (bySlug.title || bySlug.post_title)) return bySlug;
  } catch {
    // not found / 400
  }

  try {
    const byEncoded = await fetchPodcastByEncodedId(id);
    if (byEncoded && (byEncoded.title || byEncoded.post_title)) return byEncoded;
  } catch {
    // not found / 400
  }

  return null;
}

async function filterEpisodesWithDetail(
  episodes: PodcastEpisode[],
): Promise<PodcastEpisode[]> {
  if (!isPodcastApiConfigured() || episodes.length === 0) return episodes;

  const checked = await Promise.all(
    episodes.map(async (episode) => {
      const detail = await fetchPodcastDetailItem(episode.id);
      return detail ? episode : null;
    }),
  );

  return checked.filter((episode): episode is PodcastEpisode => episode !== null);
}

export async function getPodcastEpisodes(): Promise<PodcastEpisode[]> {
  try {
    // Fetch extra candidates so filtering out missing-detail rows can still fill the section.
    const items = await loadApiPodcastItems(PODCAST_SECTION_LIMIT * 3);
    const mapped = mapPodcastItemsToEpisodes(items);
    if (mapped.length) {
      const withDetail = await filterEpisodesWithDetail(mapped);
      return withDetail.slice(0, PODCAST_SECTION_LIMIT);
    }
  } catch (error) {
    console.error('[podcasts] Failed to load listing:', error);
  }

  // Static design fallback — keeps “Podcasts of Young India” working offline.
  return PODCAST_EPISODES.map((episode) => ({
    ...episode,
    href: episode.href ?? `/success-stories/podcasts/${episode.id}`,
  }));
}

export async function getPodcastDetailContent(
  id: string,
): Promise<DetailPageContent | null> {
  const staticContent = getDetailByTypeAndId('podcast', id);

  if (!isPodcastApiConfigured()) {
    return staticContent;
  }

  try {
    const item = await fetchPodcastDetailItem(id);

    // Detail API miss — hide for now (no listing-only / invented pages).
    if (!item) return null;

    // SEO detail is often sparse (no slug / video_link). Prefer the route id as
    // slug and fill playback fields from the listing card when available.
    const list = await loadApiPodcastItems(PODCAST_SECTION_LIMIT * 3).catch(
      () => [] as PodcastApiItem[],
    );
    const listMatch =
      list.find((entry) => resolvePodcastId(entry) === id) ??
      list.find(
        (entry) =>
          String(entry.encoded_id ?? '') === id ||
          String(entry.post_id ?? '') === id ||
          String(entry.id ?? '') === String(item.id ?? ''),
      ) ??
      null;

    const enriched: PodcastApiItem = {
      ...(listMatch ?? {}),
      ...item,
      slug: item.slug || item.post_name || id,
      video_link: item.video_link || listMatch?.video_link,
      video_file: item.video_file || listMatch?.video_file,
      video_type: item.video_type || listMatch?.video_type,
      thumbnail:
        item.thumbnail ||
        item.featured_image ||
        listMatch?.thumbnail ||
        listMatch?.featured_image,
    };

    const relatedSource = list.filter(
      (entry) => resolvePodcastId(entry) !== resolvePodcastId(enriched),
    );
    const relatedCandidates = relatedSource
      .map((entry) => mapPodcastItemToDetailContent(entry))
      .filter((entry): entry is DetailPageContent => entry !== null)
      .slice(0, PODCAST_SECTION_LIMIT);

    const relatedMapped: DetailPageContent[] = [];
    for (const candidate of relatedCandidates) {
      if (relatedMapped.length >= 3) break;
      const ok = await fetchPodcastDetailItem(candidate.id);
      if (ok) relatedMapped.push(candidate);
    }

    return (
      mapPodcastItemToDetailContent(
        enriched,
        relatedMapped.map((entry) => entry.id),
        relatedMapped,
      ) ?? null
    );
  } catch (error) {
    console.error(`[podcasts] Failed to load detail for id=${id}:`, error);
    return null;
  }
}

export async function getAllPodcastDetailIds(): Promise<string[]> {
  if (!isPodcastApiConfigured()) {
    return getAllDetailIds('podcast');
  }

  try {
    const episodes = await getPodcastEpisodes();
    if (episodes.length) return episodes.map((episode) => episode.id);
  } catch {
    // fall through
  }

  return getAllDetailIds('podcast');
}

export async function getPodcastEpisodeCard(
  id: string,
): Promise<PodcastEpisode | null> {
  const episodes = await getPodcastEpisodes();
  const fromList = episodes.find((episode) => episode.id === id);
  if (fromList) return fromList;

  try {
    const item =
      (await fetchPodcastBySlug(id).catch(() => null)) ??
      (await fetchPodcastByEncodedId(id).catch(() => null));
    return item ? mapPodcastItemToEpisode(item) : null;
  } catch {
    return null;
  }
}
