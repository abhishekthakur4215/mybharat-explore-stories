import type { PodcastApiItem, PodcastListingResponse } from '@/types/podcast';

/** Normalize list/detail podcast API envelopes into a flat item array. */
export function unwrapPodcastList(payload: unknown): PodcastApiItem[] {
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
