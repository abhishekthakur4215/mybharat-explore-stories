import {
  PODCAST_API_TOKEN,
  PODCAST_CANDIDATE_MULTIPLIER,
  PODCAST_LISTING_URL,
  PODCAST_REVALIDATE_SECONDS,
  PODCAST_REST,
  PODCAST_SECTION_LIMIT,
  buildPodcastRestUrl,
  isPodcastApiConfigured,
  resolvePodcastApiBase,
} from '@/lib/api/podcast-config';
import { unwrapPodcastList } from '@/lib/api/podcast-unwrap';
import { fetchWithTimeout } from '@/lib/fetch-with-timeout';
import {
  mapPodcastItemToDetailContent,
  mapPodcastItemToEpisode,
  mapPodcastItemsToEpisodes,
  resolvePodcastId,
} from '@/lib/mappers/podcast-to-ui';
import { PODCAST_EPISODES, type PodcastEpisode } from '@/data/podcasts';
import { getDetailByTypeAndId, getAllDetailIds } from '@/lib/detail-content';
import type { PodcastApiItem } from '@/types/podcast';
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

async function fetchJson(url: string, init?: RequestInit): Promise<unknown> {
  const response = await fetchWithTimeout(url, {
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

/** Public AJAX listing — no token; same feed as docs `mybpm_load_more_podcast`. */
export async function fetchPodcastAjaxListing(options?: {
  page?: number;
  limit?: number;
}): Promise<PodcastApiItem[]> {
  const base = resolvePodcastApiBase();
  if (!base) return [];

  const url = `${base}${PODCAST_REST.loadMoreAjax}`;
  // Curl docs: action + page (+ optional month). Do not send unknown params.
  const body = new URLSearchParams({
    action: 'mybpm_load_more_podcast',
    page: String(options?.page ?? 1),
  });

  const response = await fetchWithTimeout(url, {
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
  const items = parsePodcastAjaxHtml(html);
  const limit = options?.limit ?? PODCAST_SECTION_LIMIT;
  return items.slice(0, limit);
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
      if (ajaxItems.length) {
        console.info(
          `[podcasts] AJAX listing ok (${ajaxItems.length}) via ${resolvePodcastApiBase()}`,
        );
        return ajaxItems;
      }
      console.warn(
        `[podcasts] AJAX listing empty via ${resolvePodcastApiBase()}`,
      );
    } catch (error) {
      console.warn(
        '[podcasts] Public AJAX listing failed:',
        error instanceof Error ? error.message : error,
      );
    }
  } else {
    console.warn('[podcasts] Podcast API base URL is not configured');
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

/**
 * Validate candidates until we fill the section — stop early instead of
 * fanning out detail checks for every over-fetched row.
 */
async function filterEpisodesWithDetail(
  episodes: PodcastEpisode[],
): Promise<PodcastEpisode[]> {
  if (!isPodcastApiConfigured() || episodes.length === 0) return episodes;

  const kept: PodcastEpisode[] = [];
  const batchSize = 4;

  for (
    let i = 0;
    i < episodes.length && kept.length < PODCAST_SECTION_LIMIT;
    i += batchSize
  ) {
    const batch = episodes.slice(i, i + batchSize);
    const checked = await Promise.all(
      batch.map(async (episode) => {
        const detail = await fetchPodcastDetailItem(episode.id);
        return detail ? episode : null;
      }),
    );

    for (const episode of checked) {
      if (!episode) continue;
      kept.push(episode);
      if (kept.length >= PODCAST_SECTION_LIMIT) break;
    }
  }

  return kept;
}

function podcastCandidateLimit(): number {
  return PODCAST_SECTION_LIMIT * PODCAST_CANDIDATE_MULTIPLIER;
}

export async function getPodcastEpisodes(): Promise<PodcastEpisode[]> {
  try {
    // Fetch extra candidates so filtering out missing-detail rows can still fill the section.
    const items = await loadApiPodcastItems(podcastCandidateLimit());
    const mapped = mapPodcastItemsToEpisodes(items);
    if (mapped.length) {
      const withDetail = await filterEpisodesWithDetail(mapped);
      if (withDetail.length) {
        return withDetail.slice(0, PODCAST_SECTION_LIMIT);
      }
      // Listing OK but detail checks empty — still show listing cards (better than static).
      return mapped.slice(0, PODCAST_SECTION_LIMIT);
    }
  } catch (error) {
    console.error('[podcasts] Failed to load listing:', error);
  }

  // Static design fallback — keeps “Podcasts of Young India” working offline.
  return PODCAST_EPISODES.map((episode) => ({
    ...episode,
    href: episode.href ?? `/podcasts/${episode.id}`,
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
    const list = await loadApiPodcastItems(podcastCandidateLimit()).catch(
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
  try {
    const item =
      (await fetchPodcastBySlug(id).catch(() => null)) ??
      (await fetchPodcastByEncodedId(id).catch(() => null));
    if (item) return mapPodcastItemToEpisode(item);
  } catch {
    // fall through to listing scan
  }

  try {
    const items = await loadApiPodcastItems(podcastCandidateLimit());
    const match = items.find((entry) => resolvePodcastId(entry) === id);
    return match ? mapPodcastItemToEpisode(match) : null;
  } catch {
    return null;
  }
}
