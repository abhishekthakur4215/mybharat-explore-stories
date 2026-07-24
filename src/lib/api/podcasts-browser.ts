/**
 * Browser-side podcast listing + detail (public WP APIs).
 * Used when SSR cannot reach WordPress (common in locked-down beta Docker),
 * but the user's browser can. WP responds with Access-Control-Allow-Origin: *.
 */
import {
  resolvePodcastApiBase,
  PODCAST_REST,
  PODCAST_SECTION_LIMIT,
} from '@/lib/api/podcast-config';
import { parsePodcastAjaxHtml } from '@/lib/api/podcasts-parse';
import {
  mapPodcastItemToDetailContent,
  mapPodcastItemsToEpisodes,
  resolvePodcastId,
} from '@/lib/mappers/podcast-to-ui';
import {
  PODCAST_EPISODES,
  type PodcastEpisode,
} from '@/data/podcasts';
import type { PodcastApiItem } from '@/types/podcast';
import type { DetailPageContent } from '@/types/detail';

const STATIC_IDS = new Set(PODCAST_EPISODES.map((episode) => episode.id));

function podcastApiBase(): string {
  return resolvePodcastApiBase() || 'https://wp-podcasts.mybharats.in';
}

/** True when homepage is still showing design-time fallback cards. */
export function isStaticPodcastFallback(episodes: PodcastEpisode[]): boolean {
  if (!episodes.length) return true;
  return episodes.every((episode) => STATIC_IDS.has(episode.id));
}

/**
 * Fetch live episodes via WordPress `mybpm_load_more_podcast` (curl #12).
 * Safe to call from the browser (CORS *).
 */
export async function fetchPodcastEpisodesInBrowser(
  limit = PODCAST_SECTION_LIMIT,
): Promise<PodcastEpisode[]> {
  const base = podcastApiBase();

  const body = new URLSearchParams({
    action: 'mybpm_load_more_podcast',
    page: '1',
  });

  const response = await fetch(`${base}${PODCAST_REST.loadMoreAjax}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'text/html,*/*',
    },
    body,
  });

  if (!response.ok) {
    throw new Error(`Podcast AJAX failed (${response.status})`);
  }

  const html = await response.text();
  const items = parsePodcastAjaxHtml(html).slice(0, limit);
  return mapPodcastItemsToEpisodes(items);
}

function unwrapSeoPodcast(payload: unknown): PodcastApiItem | null {
  if (!payload || typeof payload !== 'object') return null;
  const root = payload as Record<string, unknown>;
  const data = root.data;
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    return data as PodcastApiItem;
  }
  if (root.title || root.post_title || root.slug) {
    return root as PodcastApiItem;
  }
  return null;
}

/**
 * Detail via public SEO endpoint (curl #11) + AJAX listing for video fields.
 * Same path listing cards use when Docker SSR cannot reach WordPress.
 */
export async function fetchPodcastDetailInBrowser(
  id: string,
): Promise<DetailPageContent | null> {
  const base = podcastApiBase();
  const seoUrl = new URL(`${base}${PODCAST_REST.getPodcastSeo}`);
  seoUrl.searchParams.set('podcast_id', id);

  const seoRes = await fetch(seoUrl.toString(), {
    headers: { Accept: 'application/json' },
  });
  if (!seoRes.ok) return null;

  const seoItem = unwrapSeoPodcast(await seoRes.json());
  if (!seoItem || !(seoItem.title || seoItem.post_title)) return null;

  let listMatch: PodcastApiItem | null = null;
  let related: DetailPageContent[] = [];
  try {
    const body = new URLSearchParams({
      action: 'mybpm_load_more_podcast',
      page: '1',
    });
    const listRes = await fetch(`${base}${PODCAST_REST.loadMoreAjax}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'text/html,*/*',
      },
      body,
    });
    if (listRes.ok) {
      const items = parsePodcastAjaxHtml(await listRes.text());
      listMatch =
        items.find((entry) => resolvePodcastId(entry) === id) ??
        items.find(
          (entry) =>
            String(entry.id ?? '') === String(seoItem.id ?? '') ||
            String(entry.post_id ?? '') === String(seoItem.id ?? ''),
        ) ??
        null;
      related = items
        .filter((entry) => resolvePodcastId(entry) !== id)
        .map((entry) => mapPodcastItemToDetailContent(entry))
        .filter((entry): entry is DetailPageContent => entry !== null)
        .slice(0, 3);
    }
  } catch {
    // Listing enrichment is optional — SEO alone is enough for the page.
  }

  const enriched: PodcastApiItem = {
    ...(listMatch ?? {}),
    ...seoItem,
    slug: seoItem.slug || seoItem.post_name || id,
    video_link: seoItem.video_link || listMatch?.video_link,
    video_file: seoItem.video_file || listMatch?.video_file,
    video_type: seoItem.video_type || listMatch?.video_type,
    thumbnail:
      seoItem.thumbnail ||
      seoItem.featured_image ||
      listMatch?.thumbnail ||
      listMatch?.featured_image,
  };

  return mapPodcastItemToDetailContent(
    enriched,
    related.map((entry) => entry.id),
    related,
  );
}
