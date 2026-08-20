'use client';

import {
  PODCAST_AJAX_ACTIONS,
  PODCAST_LIST_MAX_PAGES,
  PODCAST_REST,
  PODCAST_SECTION_LIMIT,
  buildPodcastRestUrl,
  isPodcastApiConfigured,
  parsePodcastAjaxHtml,
  parsePodcastDetailHtml,
  resolvePodcastApiBase,
  resolvePodcastPagesBase,
  unwrapPodcastPayload,
} from '@/lib/api/podcast-config';
import {
  mapPodcastItemToDetailContent,
  mapPodcastItemToEpisode,
  mapPodcastItemsToEpisodes,
  resolvePodcastId,
} from '@/lib/mappers/podcast-to-ui';
import { PODCAST_EPISODES, type PodcastEpisode } from '@/data/podcasts';
import type { PodcastApiItem } from '@/types/podcast';
import type { DetailPageContent } from '@/types/detail';

async function podcastFetch(
  path: string,
  init?: RequestInit,
): Promise<Response> {
  const base = resolvePodcastApiBase();
  const url = path.startsWith('http') ? path : `${base}${path}`;
  return fetch(url, {
    cache: 'no-store',
    ...init,
  });
}

async function fetchPodcastJson(url: string): Promise<unknown> {
  const response = await podcastFetch(url, {
    headers: { Accept: 'application/json' },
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

function podcastAjaxBody(
  action: string,
  fields: Record<string, string | number | undefined>,
): URLSearchParams {
  const body = new URLSearchParams({ action });
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined || value === '') continue;
    body.set(key, String(value));
  }
  return body;
}

async function fetchPodcastAjaxHtml(
  action: string,
  fields: Record<string, string | number | undefined>,
): Promise<string> {
  const response = await podcastFetch(PODCAST_REST.loadMoreAjax, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'text/html,*/*',
    },
    body: podcastAjaxBody(action, fields),
  });

  if (!response.ok) {
    throw new Error(
      `Podcast AJAX failed (${response.status}) for ${PODCAST_REST.loadMoreAjax}`,
    );
  }

  return response.text();
}

/** Public listing via admin-ajax (MD #12). */
export async function fetchPodcastListing(options?: {
  page?: number;
  limit?: number;
  month?: string;
}): Promise<PodcastApiItem[]> {
  if (!isPodcastApiConfigured()) return [];

  const html = await fetchPodcastAjaxHtml(PODCAST_AJAX_ACTIONS.loadMore, {
    page: options?.page ?? 1,
    month: options?.month,
  });
  const limit = options?.limit;
  const items = parsePodcastAjaxHtml(html);
  return limit === undefined ? items : items.slice(0, limit);
}

/** Walk admin-ajax pages until empty so Journeys can paginate the full catalog. */
export async function fetchAllPodcastListing(options?: {
  month?: string;
  maxPages?: number;
}): Promise<PodcastApiItem[]> {
  if (!isPodcastApiConfigured()) return [];

  const maxPages = options?.maxPages ?? PODCAST_LIST_MAX_PAGES;
  const all: PodcastApiItem[] = [];
  const seen = new Set<string>();

  for (let page = 1; page <= maxPages; page += 1) {
    const html = await fetchPodcastAjaxHtml(PODCAST_AJAX_ACTIONS.loadMore, {
      page,
      month: options?.month,
    });
    const batch = parsePodcastAjaxHtml(html);
    if (batch.length === 0) break;

    let added = 0;
    for (const item of batch) {
      const id = resolvePodcastId(item);
      if (!id || seen.has(id)) continue;
      seen.add(id);
      all.push(item);
      added += 1;
    }

    if (added === 0) break;
  }

  return all;
}

function findPodcastInList(
  items: PodcastApiItem[],
  id: string,
): PodcastApiItem | null {
  return (
    items.find((entry) => resolvePodcastId(entry) === id) ??
    items.find(
      (entry) =>
        String(entry.encoded_id ?? '') === id ||
        String(entry.post_id ?? '') === id ||
        String(entry.id ?? '') === id,
    ) ??
    null
  );
}

function enrichPodcastItem(
  item: PodcastApiItem,
  listMatch: PodcastApiItem | null,
  routeId: string,
): PodcastApiItem {
  // Prefer detail/SEO fields over truncated AJAX listing cards.
  return {
    ...(listMatch ?? {}),
    ...item,
    slug: item.slug || item.post_name || listMatch?.slug || routeId,
    title: item.title || item.post_title || listMatch?.title,
    description:
      item.description ||
      item.post_content ||
      item.content ||
      listMatch?.description,
    tags: item.tags?.length
      ? item.tags
      : item.categories?.length
        ? item.categories
        : listMatch?.tags,
    episode: item.episode ?? item.episode_number ?? listMatch?.episode,
    guests: item.guests?.length ? item.guests : listMatch?.guests,
    interviewer_name: item.interviewer_name || listMatch?.interviewer_name,
    interviewer_designation:
      item.interviewer_designation || listMatch?.interviewer_designation,
    video_link: item.video_link || listMatch?.video_link,
    video_file: item.video_file || listMatch?.video_file,
    video_type: item.video_type || listMatch?.video_type,
    thumbnail:
      item.thumbnail ||
      item.featured_image ||
      listMatch?.thumbnail ||
      listMatch?.featured_image,
    views: item.views ?? listMatch?.views,
    likes: item.likes ?? listMatch?.likes,
    publish_date:
      item.publish_date ||
      item.posted_date ||
      item.post_date ||
      item.published_date ||
      item.published_at ||
      item.date ||
      listMatch?.publish_date,
    post_id: item.post_id ?? listMatch?.post_id ?? item.id,
  };
}

function mapListingItemToDetail(
  item: PodcastApiItem,
  items: PodcastApiItem[],
): DetailPageContent | null {
  const related = items
    .filter((entry) => resolvePodcastId(entry) !== resolvePodcastId(item))
    .map((entry) => mapPodcastItemToDetailContent(entry))
    .filter((entry): entry is DetailPageContent => entry !== null)
    .slice(0, 3);

  return (
    mapPodcastItemToDetailContent(
      item,
      related.map((entry) => entry.id),
      related,
    ) ?? null
  );
}

/**
 * MD #11 — `GET {NEXT_PUBLIC_PODCAST_API_BASE_URL}/wp-json/mybpm/v1/get-podcast-detail-seo?podcast_id={slug}`
 */
export async function fetchPodcastBySlug(
  slug: string,
): Promise<PodcastApiItem | null> {
  const url = buildPodcastRestUrl(PODCAST_REST.getPodcastSeo, {
    podcast_id: slug,
  });
  const payload = await fetchPodcastJson(url);
  return unwrapPodcastPayload(payload);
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
  const payload = await fetchPodcastJson(url);
  return unwrapPodcastPayload(payload);
}

/** Public WP detail HTML when SEO REST is not registered on the API host. */
async function fetchPodcastDetailFromPagesHtml(
  slug: string,
): Promise<PodcastApiItem | null> {
  const bases = [
    resolvePodcastPagesBase(),
    resolvePodcastApiBase(),
  ].filter((base, index, all) => base && all.indexOf(base) === index);

  for (const base of bases) {
    const url = `${base}/pages/podcasts/${encodeURIComponent(slug)}`;
    try {
      const response = await fetch(url, {
        cache: 'no-store',
        headers: { Accept: 'text/html,*/*' },
      });
      if (!response.ok) continue;
      const html = await response.text();
      const parsed = parsePodcastDetailHtml(html, slug);
      if (parsed?.title) return parsed;
    } catch {
      // try next base
    }
  }

  return null;
}

async function fetchPodcastDetailItem(id: string): Promise<PodcastApiItem | null> {
  try {
    const bySlug = await fetchPodcastBySlug(id);
    if (bySlug && (bySlug.title || bySlug.post_title)) return bySlug;
  } catch (error) {
    console.warn(
      `[podcasts] SEO detail failed for slug=${id}:`,
      error instanceof Error ? error.message : error,
    );
  }

  try {
    const byEncoded = await fetchPodcastByEncodedId(id);
    if (byEncoded && (byEncoded.title || byEncoded.post_title)) return byEncoded;
  } catch {
    // not found / 400
  }

  try {
    const fromHtml = await fetchPodcastDetailFromPagesHtml(id);
    if (fromHtml?.title) return fromHtml;
  } catch (error) {
    console.warn(
      `[podcasts] Pages HTML detail failed for slug=${id}:`,
      error instanceof Error ? error.message : error,
    );
  }

  return null;
}

/**
 * Detail page: SEO REST → get-podcast → pages HTML → listing enrich/related.
 * Avoid walking every admin-ajax page on each detail view (home Journeys does that).
 */
export async function fetchPodcastDetail(
  id: string,
): Promise<DetailPageContent | null> {
  if (!isPodcastApiConfigured()) return null;

  try {
    const item = await fetchPodcastDetailItem(id);

    // One listing page is enough for related + light enrich (publish_date, etc.).
    let list = await fetchPodcastListing().catch(() => [] as PodcastApiItem[]);
    let listMatch = findPodcastInList(list, id);

    // Only walk the full AJAX catalog when we still have no detail payload.
    if (!item && !listMatch) {
      list = await fetchAllPodcastListing().catch(() => [] as PodcastApiItem[]);
      listMatch = findPodcastInList(list, id);
    }

    const resolved = item ?? listMatch;
    if (!resolved) return null;

    const enriched = enrichPodcastItem(resolved, listMatch, id);
    return mapListingItemToDetail(enriched, list.length ? list : [enriched]);
  } catch (error) {
    console.error(`[podcasts] Failed to load detail for id=${id}:`, error);
    return null;
  }
}

function staticPodcastEpisodesFallback(): PodcastEpisode[] {
  return PODCAST_EPISODES.map((episode) => ({
    ...episode,
    href: episode.href ?? `/podcasts/${episode.id}`,
  }));
}

/** Homepage / carousel episodes with static design fallback. */
export async function fetchPodcastEpisodes(
  limit = PODCAST_SECTION_LIMIT,
): Promise<PodcastEpisode[]> {
  try {
    const items = await fetchPodcastListing({ limit });
    const mapped = mapPodcastItemsToEpisodes(items);
    if (mapped.length) return mapped.slice(0, limit);
  } catch (error) {
    console.warn(
      '[podcasts] Listing failed:',
      error instanceof Error ? error.message : error,
    );
  }

  return staticPodcastEpisodesFallback();
}

/** Full catalog for Journeys › Podcasts tab (paginated client-side). */
export async function fetchAllPodcastEpisodes(): Promise<PodcastEpisode[]> {
  try {
    const items = await fetchAllPodcastListing();
    const mapped = mapPodcastItemsToEpisodes(items);
    if (mapped.length) return mapped;
  } catch (error) {
    console.warn(
      '[podcasts] Full listing failed:',
      error instanceof Error ? error.message : error,
    );
  }

  return staticPodcastEpisodesFallback();
}
