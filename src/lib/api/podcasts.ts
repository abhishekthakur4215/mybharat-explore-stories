'use client';

import {
  PODCAST_AJAX_ACTIONS,
  PODCAST_REST,
  PODCAST_SECTION_LIMIT,
  buildPodcastRestUrl,
  isPodcastApiConfigured,
  parsePodcastAjaxHtml,
  resolvePodcastApiBase,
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
  const limit = options?.limit ?? PODCAST_SECTION_LIMIT;
  return parsePodcastAjaxHtml(html).slice(0, limit);
}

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
  return {
    ...(listMatch ?? {}),
    ...item,
    slug: item.slug || item.post_name || routeId,
    video_link: item.video_link || listMatch?.video_link,
    video_file: item.video_file || listMatch?.video_file,
    video_type: item.video_type || listMatch?.video_type,
    thumbnail:
      item.thumbnail ||
      item.featured_image ||
      listMatch?.thumbnail ||
      listMatch?.featured_image,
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

async function fetchPodcastDetailItem(id: string): Promise<PodcastApiItem | null> {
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

/** Detail page content (MD #11 + #4, enriched from listing). */
export async function fetchPodcastDetail(
  id: string,
): Promise<DetailPageContent | null> {
  if (!isPodcastApiConfigured()) return null;

  try {
    const item = await fetchPodcastDetailItem(id);
    if (!item) return null;

    const list = await fetchPodcastListing().catch(() => [] as PodcastApiItem[]);
    const listMatch = findPodcastInList(list, id);
    const enriched = enrichPodcastItem(item, listMatch, id);
    return mapListingItemToDetail(enriched, list);
  } catch (error) {
    console.error(`[podcasts] Failed to load detail for id=${id}:`, error);
    return null;
  }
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

  return PODCAST_EPISODES.map((episode) => ({
    ...episode,
    href: episode.href ?? `/podcasts/${episode.id}`,
  }));
}
