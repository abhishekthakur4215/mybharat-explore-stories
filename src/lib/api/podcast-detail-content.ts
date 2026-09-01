/**
 * Server-safe public podcast detail fetch for generateMetadata / OG tags.
 * Do not import from `podcasts.ts` (`'use client'`).
 */

import {
  PODCAST_REST,
  buildPodcastRestUrl,
  isPodcastApiConfigured,
  unwrapPodcastPayload,
} from '@/lib/api/podcast-config';
import { mapPodcastItemToDetailContent } from '@/lib/mappers/podcast-to-ui';
import type { PodcastApiItem } from '@/types/podcast';
import type { DetailPageContent } from '@/types/detail';

function trimRouteId(id: string): string {
  return id.split('?')[0]?.split('#')[0]?.trim() ?? '';
}

async function fetchPodcastJson(
  url: string,
): Promise<unknown | null> {
  try {
    const response = await fetch(url, {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) return null;
    const contentType = response.headers.get('content-type') ?? '';
    if (!contentType.includes('json')) return null;
    return response.json();
  } catch {
    return null;
  }
}

function usableItem(item: PodcastApiItem | null): PodcastApiItem | null {
  if (!item) return null;
  if (!item.title?.trim() && !item.post_title?.trim()) return null;
  return item;
}

/**
 * Public SEO REST, then get-podcast. No cookie — crawlers need OG tags.
 */
export async function getPodcastDetailContent(
  id: string,
): Promise<DetailPageContent | null> {
  const routeId = trimRouteId(id);
  if (!routeId || !isPodcastApiConfigured()) return null;

  const seoPayload = await fetchPodcastJson(
    buildPodcastRestUrl(PODCAST_REST.getPodcastSeo, { podcast_id: routeId }),
  );
  let item = usableItem(unwrapPodcastPayload(seoPayload));

  if (!item) {
    const detailPayload = await fetchPodcastJson(
      buildPodcastRestUrl(PODCAST_REST.getPodcast, {
        encoded_id: routeId,
        podcast_id: routeId,
        podcast_key: routeId,
        post_id: routeId,
      }),
    );
    item = usableItem(unwrapPodcastPayload(detailPayload));
  }

  if (!item) return null;
  const mapped = mapPodcastItemToDetailContent(item);
  if (!mapped) return null;
  const description =
    mapped.description.trim() || mapped.body[0]?.trim() || '';
  return { ...mapped, description };
}
