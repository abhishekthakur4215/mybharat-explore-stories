import {
  PODCAST_AJAX_ACTIONS,
  PODCAST_LIST_MAX_PAGES,
  PODCAST_REST,
  parsePodcastAjaxHtml,
  resolvePodcastApiBase,
} from '@/lib/api/podcast-config';
import type { PodcastApiItem } from '@/types/podcast';

const CACHE_TTL_MS = 60_000;

let catalogCache: { items: PodcastApiItem[]; at: number } | null = null;

async function fetchAjaxHtmlPage(page: number): Promise<PodcastApiItem[]> {
  const body = new URLSearchParams({
    action: PODCAST_AJAX_ACTIONS.loadMore,
    page: String(page),
  });
  const response = await fetch(
    `${resolvePodcastApiBase()}${PODCAST_REST.loadMoreAjax}`,
    {
      method: 'POST',
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'text/html,*/*',
      },
      body,
    },
  );
  if (!response.ok) return [];
  return parsePodcastAjaxHtml(await response.text());
}

/** Server-only public catalog. Browser still POSTs `{ page, limit }` JSON. */
export async function fetchPublicAjaxCatalog(): Promise<PodcastApiItem[]> {
  if (catalogCache && Date.now() - catalogCache.at < CACHE_TTL_MS) {
    return catalogCache.items;
  }

  const all: PodcastApiItem[] = [];
  const seen = new Set<string>();

  for (let page = 1; page <= PODCAST_LIST_MAX_PAGES; page += 1) {
    const batch = await fetchAjaxHtmlPage(page);
    if (batch.length === 0) break;

    let added = 0;
    for (const item of batch) {
      const id = String(item.slug ?? item.id ?? item.podcast_id ?? '').trim();
      if (!id || seen.has(id)) continue;
      seen.add(id);
      all.push(item);
      added += 1;
    }
    if (added === 0) break;
  }

  catalogCache = { items: all, at: Date.now() };
  return all;
}

export function slicePublicPodcastCatalog(
  items: PodcastApiItem[],
  page: number,
  limit: number,
): {
  podcasts: PodcastApiItem[];
  total: number;
  meta: { page: number; limit: number; total: number; totalPages: number };
} {
  const start = (page - 1) * limit;
  const podcasts = items.slice(start, start + limit);
  const total = items.length;
  return {
    podcasts,
    total,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit) || 1),
    },
  };
}
