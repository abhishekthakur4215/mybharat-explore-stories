/**
 * Browser-side podcast listing (public AJAX).
 * Used when SSR cannot reach WordPress (common in locked-down beta Docker),
 * but the user's browser can. WP responds with Access-Control-Allow-Origin: *.
 */
import { resolvePodcastApiBase, PODCAST_REST, PODCAST_SECTION_LIMIT } from '@/lib/api/podcast-config';
import { parsePodcastAjaxHtml } from '@/lib/api/podcasts-parse';
import { mapPodcastItemsToEpisodes } from '@/lib/mappers/podcast-to-ui';
import {
  PODCAST_EPISODES,
  type PodcastEpisode,
} from '@/data/podcasts';

const STATIC_IDS = new Set(PODCAST_EPISODES.map((episode) => episode.id));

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
  // Prefer env; always land on the WordPress podcast host (never yuva platform).
  const base =
    resolvePodcastApiBase() || 'https://wp-podcasts.mybharats.in';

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
