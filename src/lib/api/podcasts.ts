'use client';

import {
  PODCAST_AJAX_ACTIONS,
  PODCAST_FALLBACK_IMAGE,
  PODCAST_LIST_MAX_PAGES,
  PODCAST_MODERATION_STATUS,
  PODCAST_REST,
  PODCAST_SECTION_LIMIT,
  buildPodcastRestUrl,
  isPodcastApiConfigured,
  parsePodcastAjaxHtml,
  parsePodcastDetailHtml,
  resolvePodcastAjaxUrl,
  resolvePodcastApiBase,
  resolvePodcastPagesBases,
  resolvePodcastPagesHtmlUrl,
  unwrapPodcastList,
  unwrapPodcastPayload,
} from '@/lib/api/podcast-config';
import {
  mapPodcastItemToDetailContent,
  mapPodcastItemToEpisode,
  mapPodcastItemsToEpisodes,
  preferPodcastThumbnail,
  resolvePodcastCategoryTags,
  resolvePodcastId,
  resolvePodcastNumericId,
  isYouTubeThumbnailUrl,
} from '@/lib/mappers/podcast-to-ui';
import { podcastAuthHeadersFromToken, readAuthToken } from '@/lib/auth-token';
import { readPodcastMetaCache } from '@/lib/admin/podcast-meta-cache';
import { fetchPodcastAdminItem } from '@/lib/api/podcast-write';
import { PODCAST_EPISODES, type PodcastEpisode } from '@/data/podcasts';
import type { PodcastApiItem } from '@/types/podcast';
import type { DetailPageContent } from '@/types/detail';
import { firstString } from '@/lib/strings';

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
  const url = resolvePodcastAjaxUrl();
  const response = await fetch(url, {
    method: 'POST',
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'text/html,*/*',
    },
    body: podcastAjaxBody(action, fields),
  });

  if (!response.ok) {
    throw new Error(`Podcast AJAX failed (${response.status}) for ${url}`);
  }

  return response.text();
}

/** Public listing via admin-ajax (MD #12). */
export async function fetchPodcastListing(options?: {
  page?: number;
  limit?: number;
  month?: string;
  token?: string;
}): Promise<PodcastApiItem[]> {
  if (!isPodcastApiConfigured()) return [];

  const html = await fetchPodcastAjaxHtml(PODCAST_AJAX_ACTIONS.loadMore, {
    page: options?.page ?? 1,
    month: options?.month,
  });
  const limit = options?.limit;
  const items = parsePodcastAjaxHtml(html);
  const sliced = limit === undefined ? items : items.slice(0, limit);
  return enrichPodcastListingWithAuthCovers(sliced, { token: options?.token });
}

/** Walk admin-ajax pages until empty so Journeys can paginate the full catalog. */
export async function fetchAllPodcastListing(options?: {
  month?: string;
  maxPages?: number;
  token?: string;
  /** Already-fetched page-1 items; remaining pages start at 2. */
  seed?: PodcastApiItem[];
}): Promise<PodcastApiItem[]> {
  if (!isPodcastApiConfigured()) return [];

  const maxPages = options?.maxPages ?? PODCAST_LIST_MAX_PAGES;
  const all: PodcastApiItem[] = [];
  const seen = new Set<string>();

  for (const item of options?.seed ?? []) {
    const id = resolvePodcastId(item);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    all.push(item);
  }

  const startPage = all.length > 0 ? 2 : 1;

  for (let page = startPage; page <= maxPages; page += 1) {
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

  return enrichPodcastListingWithAuthCovers(all, { token: options?.token });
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
  // Prefer detail/SEO fields over truncated AJAX listing cards —
  // except thumbnails: SEO often returns YouTube auto-thumbs while list/admin
  // have the uploaded cover.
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
        : listMatch?.tags?.length
          ? listMatch.tags
          : listMatch?.categories,
    categories: item.categories?.length
      ? item.categories
      : listMatch?.categories,
    episode: item.episode ?? item.episode_number ?? listMatch?.episode,
    guests: item.guests?.length ? item.guests : listMatch?.guests,
    interviewer_name: item.interviewer_name || listMatch?.interviewer_name,
    interviewer_designation:
      item.interviewer_designation || listMatch?.interviewer_designation,
    interviewer_thumb:
      item.interviewer_thumb ||
      item.interviewer_image ||
      listMatch?.interviewer_thumb ||
      listMatch?.interviewer_image,
    interviewer_toggle: item.interviewer_toggle ?? listMatch?.interviewer_toggle,
    guest_toggle: item.guest_toggle ?? listMatch?.guest_toggle,
    video_link: item.video_link || listMatch?.video_link,
    video_file: item.video_file || listMatch?.video_file,
    video_type: item.video_type || listMatch?.video_type,
    thumbnail: preferPodcastThumbnail(
      item.thumbnail,
      item.featured_image,
      item.image,
      listMatch?.thumbnail,
      listMatch?.featured_image,
      listMatch?.image,
    ),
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

function titleKey(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

async function fetchAuthPodcastCatalog(
  token: string,
): Promise<PodcastApiItem[]> {
  try {
    const response = await fetch(
      buildPodcastRestUrl(PODCAST_REST.listPodcasts, {
        page: 1,
        limit: 100,
        status: PODCAST_MODERATION_STATUS.published,
      }),
      {
        cache: 'no-store',
        headers: {
          Accept: 'application/json',
          ...podcastAuthHeadersFromToken(token),
        },
      },
    );
    if (!response.ok) return [];
    const payload = (await response.json().catch(() => null)) as unknown;
    return unwrapPodcastList(payload);
  } catch {
    return [];
  }
}

function findAuthCoverMatch(
  item: PodcastApiItem,
  authItems: PodcastApiItem[],
  routeId?: string,
): PodcastApiItem | undefined {
  const targetTitle = titleKey(firstString(item.title, item.post_title));
  const targetSlug = firstString(item.slug, item.post_name, routeId);
  const itemIds = [item.id, item.post_id, item.podcast_id]
    .map((value) => String(value ?? '').trim())
    .filter(Boolean);

  return (
    (routeId
      ? authItems.find((entry) => resolvePodcastId(entry) === routeId)
      : undefined) ||
    (targetSlug
      ? authItems.find(
          (entry) =>
            firstString(entry.slug, entry.post_name) === targetSlug ||
            resolvePodcastId(entry) === targetSlug,
        )
      : undefined) ||
    (itemIds.length
      ? authItems.find((entry) => {
          const entryIds = [
            entry.id,
            entry.post_id,
            entry.podcast_id,
            entry.encoded_id,
          ]
            .map((value) => String(value ?? '').trim())
            .filter(Boolean);
          return entryIds.some((id) => itemIds.includes(id));
        })
      : undefined) ||
    (targetTitle
      ? authItems.find(
          (entry) =>
            titleKey(firstString(entry.title, entry.post_title)) ===
            targetTitle,
        )
      : undefined)
  );
}

function resolveCachedCover(item: PodcastApiItem): string {
  const cached = readPodcastMetaCache([
    item.slug,
    item.post_name,
    item.encoded_id,
    item.post_id,
    item.id,
    item.title,
    item.post_title,
  ]);
  if (!cached) return '';
  const url = cached.thumbnailUrl?.trim() || '';
  if (url && !isYouTubeThumbnailUrl(url)) return url;
  if (cached.useDefaultCover) return PODCAST_FALLBACK_IMAGE;
  return '';
}

function hasUploadedCover(item: PodcastApiItem): boolean {
  const thumb = preferPodcastThumbnail(
    item.thumbnail,
    item.featured_image,
    item.image,
  );
  return Boolean(
    thumb &&
      !isYouTubeThumbnailUrl(thumb) &&
      thumb !== PODCAST_FALLBACK_IMAGE,
  );
}

function hasUsableCover(item: PodcastApiItem): boolean {
  const thumb = preferPodcastThumbnail(
    item.thumbnail,
    item.featured_image,
    item.image,
  );
  return Boolean(thumb && !isYouTubeThumbnailUrl(thumb));
}

/**
 * Copy category/tags from a richer detail/auth payload onto a listing card.
 * Detail pages already have these; Journeys listing often does not.
 */
function mergePodcastCategoryFields(
  item: PodcastApiItem,
  source: PodcastApiItem,
): PodcastApiItem {
  if (resolvePodcastCategoryTags(item).length > 0) return item;

  const sourceDesc = firstString(
    source.description,
    source.post_content,
    source.content,
  );
  const itemDesc = firstString(
    item.description,
    item.post_content,
    item.content,
  );
  const preferSourceDesc =
    /ss-category/i.test(sourceDesc) && !/ss-category/i.test(itemDesc);

  return {
    ...item,
    categories: item.categories?.length
      ? item.categories
      : source.categories?.length
        ? source.categories
        : item.categories,
    tags: item.tags?.length ? item.tags : source.tags,
    interviewer_designation:
      item.interviewer_designation?.trim() ||
      source.interviewer_designation?.trim() ||
      item.interviewer_designation,
    description: preferSourceDesc
      ? sourceDesc || item.description
      : item.description || source.description,
    post_content: preferSourceDesc
      ? source.post_content || sourceDesc || item.post_content
      : item.post_content || source.post_content,
  };
}

/** Fill missing listing categories from the same SEO/detail APIs the detail page uses. */
async function enrichPodcastListingWithDetailCategories(
  items: PodcastApiItem[],
): Promise<PodcastApiItem[]> {
  const missing = items
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => resolvePodcastCategoryTags(item).length === 0)
    // Bound cost: Journeys still shows chips for the first pages while filters
    // cover whatever we could enrich without N×SEO for the whole catalog.
    .slice(0, 40);
  if (!missing.length) return items;

  const next = [...items];
  const concurrency = 6;
  for (let i = 0; i < missing.length; i += concurrency) {
    const batch = missing.slice(i, i + concurrency);
    await Promise.all(
      batch.map(async ({ item, index }) => {
        const routeId = resolvePodcastId(item);
        if (!routeId) return;
        try {
          let detail: PodcastApiItem | null = null;
          try {
            detail = await fetchPodcastBySlug(routeId);
          } catch {
            detail = null;
          }
          if (!detail?.title && !detail?.post_title) {
            try {
              detail = await fetchPodcastByEncodedId(routeId);
            } catch {
              detail = null;
            }
          }
          if (!detail) return;
          const hydrated = await hydratePodcastSeoFromDetail(detail, routeId);
          next[index] = mergePodcastCategoryFields(item, hydrated);
        } catch {
          // keep listing card as-is
        }
      }),
    );
  }
  return next;
}

/**
 * Overlay covers for upload-podcast form items (matched via auth/cache):
 * uploaded CDN → use it; no upload → PODCAST_FALLBACK_IMAGE.
 * Unmatched catalog items keep their AJAX thumbnails (legacy unchanged).
 * Also merges category/tags from auth catalog so Journeys matches detail chips.
 */
export async function enrichPodcastListingWithAuthCovers(
  items: PodcastApiItem[],
  options?: { token?: string },
): Promise<PodcastApiItem[]> {
  if (!items.length) return items;

  let next = items.map((item) => {
    if (hasUploadedCover(item)) return item;
    const cached = resolveCachedCover(item);
    return cached ? { ...item, thumbnail: cached } : item;
  });

  const token = readAuthToken(options?.token);
  if (token) {
    const authItems = await fetchAuthPodcastCatalog(token);
    next = next.map((item) => {
      const hit = findAuthCoverMatch(item, authItems);
      if (!hit) return item;

      let merged = mergePodcastCategoryFields(item, hit);
      if (hasUsableCover(merged)) return merged;

      const cover = preferPodcastThumbnail(
        hit.thumbnail,
        hit.featured_image,
        hit.image,
      );
      if (cover && !isYouTubeThumbnailUrl(cover)) {
        return {
          ...merged,
          thumbnail: cover,
          interviewer_name: merged.interviewer_name || hit.interviewer_name,
          interviewer_designation:
            merged.interviewer_designation || hit.interviewer_designation,
        };
      }
      // Form podcast matched in auth list but no uploaded thumb → CDN default.
      return {
        ...merged,
        thumbnail: PODCAST_FALLBACK_IMAGE,
        interviewer_name: merged.interviewer_name || hit.interviewer_name,
        interviewer_designation:
          merged.interviewer_designation || hit.interviewer_designation,
      };
    });

    const stillMissing = next
      .map((item, index) => ({ item, index }))
      .filter(({ item }) => !hasUsableCover(item))
      .filter(({ item }) => Boolean(findAuthCoverMatch(item, authItems)))
      .slice(0, 12);

    if (stillMissing.length) {
      await Promise.all(
        stillMissing.map(async ({ item, index }) => {
          const routeId = resolvePodcastId(item);
          if (!routeId) return;
          try {
            const detail = await fetchPodcastAdminItem(routeId, token);
            if (!detail) {
              next[index] = { ...item, thumbnail: PODCAST_FALLBACK_IMAGE };
              return;
            }
            const cover = preferPodcastThumbnail(
              detail.thumbnail,
              detail.featured_image,
              detail.image,
            );
            next[index] = {
              ...mergePodcastCategoryFields(item, detail),
              thumbnail:
                cover && !isYouTubeThumbnailUrl(cover)
                  ? cover
                  : PODCAST_FALLBACK_IMAGE,
            };
          } catch {
            next[index] = { ...item, thumbnail: PODCAST_FALLBACK_IMAGE };
          }
        }),
      );
    }
  }

  return enrichPodcastListingWithDetailCategories(next);
}

/**
 * Public SEO often ships YouTube posters. When the viewer is signed in,
 * overlay the uploaded cover from authenticated list-podcasts.
 */
async function overlayAuthPodcastCover(
  item: PodcastApiItem,
  routeId: string,
): Promise<PodcastApiItem> {
  const currentThumb = firstString(
    item.thumbnail,
    item.featured_image,
    item.image,
  );
  if (currentThumb && !isYouTubeThumbnailUrl(currentThumb)) return item;

  const token = readAuthToken();
  if (!token) return item;

  const authItems = await fetchAuthPodcastCatalog(token);
  const hit = findAuthCoverMatch(item, authItems, routeId);
  if (!hit) return item;

  const cover = preferPodcastThumbnail(
    hit.thumbnail,
    hit.featured_image,
    hit.image,
  );
  if (cover && !isYouTubeThumbnailUrl(cover)) {
    return {
      ...item,
      thumbnail: cover,
      video_link: item.video_link || hit.video_link,
      video_type: item.video_type || hit.video_type,
      interviewer_name: item.interviewer_name || hit.interviewer_name,
      interviewer_designation:
        item.interviewer_designation || hit.interviewer_designation,
      interviewer_thumb:
        item.interviewer_thumb ||
        hit.interviewer_thumb ||
        hit.interviewer_image,
      interviewer_toggle: item.interviewer_toggle ?? hit.interviewer_toggle,
      guest_toggle: item.guest_toggle ?? hit.guest_toggle,
      guests: item.guests?.length ? item.guests : hit.guests,
    };
  }

  // Matched form podcast without uploaded cover — use CDN default, not YouTube.
  return {
    ...item,
    thumbnail: PODCAST_FALLBACK_IMAGE,
    video_link: item.video_link || hit.video_link,
    video_type: item.video_type || hit.video_type,
    interviewer_name: item.interviewer_name || hit.interviewer_name,
    interviewer_designation:
      item.interviewer_designation || hit.interviewer_designation,
    interviewer_thumb:
      item.interviewer_thumb ||
      hit.interviewer_thumb ||
      hit.interviewer_image,
    interviewer_toggle: item.interviewer_toggle ?? hit.interviewer_toggle,
    guest_toggle: item.guest_toggle ?? hit.guest_toggle,
    guests: item.guests?.length ? item.guests : hit.guests,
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

/**
 * Public get-podcast by raw WP post id only.
 * Sending encoded_id/podcast_id as the numeric id 404s on the plugin
 * (hydrate must not reuse fetchPodcastByEncodedId).
 */
async function fetchPodcastByPostId(
  postId: string,
): Promise<PodcastApiItem | null> {
  const url = buildPodcastRestUrl(PODCAST_REST.getPodcast, {
    post_id: postId,
  });
  const payload = await fetchPodcastJson(url);
  return unwrapPodcastPayload(payload);
}

/**
 * SEO often returns only id/title/description/thumbnail. Public get-podcast
 * still has the form category stash (`interviewer_designation`) plus guests
 * and the uploaded cover. Hydrate when those are missing.
 */
async function hydratePodcastSeoFromDetail(
  item: PodcastApiItem,
  routeId?: string,
): Promise<PodcastApiItem> {
  const hasCategory = resolvePodcastCategoryTags(item).length > 0;
  const hasPeople =
    Boolean(item.guests?.length) && Boolean(item.interviewer_name?.trim());
  const hasCover = hasUsableCover(item);
  if (hasCategory && hasPeople && hasCover) return item;

  const numericId = resolvePodcastNumericId(item);
  if (!numericId) return item;

  try {
    const full = await fetchPodcastByPostId(numericId);
    if (!full) return item;
    return enrichPodcastItem(
      item,
      full,
      routeId || resolvePodcastId(item),
    );
  } catch {
    return item;
  }
}

/** Public WP/Yuva detail HTML — source of guest + interviewer for legacy episodes. */
async function fetchPodcastDetailFromPagesHtml(
  slug: string,
): Promise<PodcastApiItem | null> {
  // In the browser, CORS blocks direct Yuva HTML — use the Next proxy.
  if (typeof window !== 'undefined') {
    try {
      const response = await fetch(resolvePodcastPagesHtmlUrl(slug), {
        cache: 'no-store',
        headers: { Accept: 'text/html,*/*' },
      });
      if (!response.ok) return null;
      const html = await response.text();
      if (html.length < 1000) return null;
      return parsePodcastDetailHtml(html, slug);
    } catch {
      return null;
    }
  }

  const bases = resolvePodcastPagesBases();
  for (const base of bases) {
    const url = `${base}/pages/podcasts/${encodeURIComponent(slug)}`;
    try {
      const response = await fetch(url, {
        cache: 'no-store',
        headers: { Accept: 'text/html,*/*' },
      });
      if (!response.ok) continue;
      const html = await response.text();
      if (html.length < 1000) continue;
      const parsed = parsePodcastDetailHtml(html, slug);
      if (parsed?.title) return parsed;
    } catch {
      // try next base
    }
  }

  return null;
}

async function mergePodcastPeopleFields(
  item: PodcastApiItem,
  routeId: string,
): Promise<PodcastApiItem> {
  const needsGuests = !item.guests?.length;
  const needsInterviewer = !item.interviewer_name?.trim();
  if (!needsGuests && !needsInterviewer) return item;

  let merged: PodcastApiItem = { ...item };

  // Legacy guest/interviewer blocks live on Yuva `/pages/podcasts/{slug}` HTML.
  // Prefer this over auth list — SEO omits people and list often does too.
  if (needsGuests || needsInterviewer) {
    try {
      const fromHtml = await fetchPodcastDetailFromPagesHtml(routeId);
      if (fromHtml) {
        merged = {
          ...merged,
          guests: merged.guests?.length ? merged.guests : fromHtml.guests,
          interviewer_name:
            merged.interviewer_name || fromHtml.interviewer_name,
          interviewer_designation:
            merged.interviewer_designation || fromHtml.interviewer_designation,
          interviewer_thumb:
            merged.interviewer_thumb || fromHtml.interviewer_thumb,
          interviewer_toggle:
            merged.interviewer_toggle ?? fromHtml.interviewer_toggle,
          guest_toggle: merged.guest_toggle ?? fromHtml.guest_toggle,
          episode: merged.episode ?? fromHtml.episode,
          publish_date: merged.publish_date || fromHtml.publish_date,
          tags: merged.tags?.length ? merged.tags : fromHtml.tags,
        };
      }
    } catch {
      // continue to auth enrich
    }
  }

  if (merged.guests?.length && merged.interviewer_name?.trim()) {
    return merged;
  }

  const token = readAuthToken();
  if (!token) return merged;

  const authItems = await fetchAuthPodcastCatalog(token);
  const hit = findAuthCoverMatch(merged, authItems, routeId);
  if (hit) {
    merged = {
      ...merged,
      guests: merged.guests?.length ? merged.guests : hit.guests,
      interviewer_name: merged.interviewer_name || hit.interviewer_name,
      interviewer_designation:
        merged.interviewer_designation || hit.interviewer_designation,
      interviewer_thumb:
        merged.interviewer_thumb ||
        hit.interviewer_thumb ||
        hit.interviewer_image,
      interviewer_toggle: merged.interviewer_toggle ?? hit.interviewer_toggle,
      guest_toggle: merged.guest_toggle ?? hit.guest_toggle,
    };
  }

  if (!merged.guests?.length || !merged.interviewer_name?.trim()) {
    try {
      const detail = await fetchPodcastAdminItem(
        resolvePodcastId(merged) || routeId,
        token,
      );
      if (detail) {
        merged = {
          ...merged,
          guests: merged.guests?.length ? merged.guests : detail.guests,
          interviewer_name: merged.interviewer_name || detail.interviewer_name,
          interviewer_designation:
            merged.interviewer_designation || detail.interviewer_designation,
          interviewer_thumb:
            merged.interviewer_thumb ||
            detail.interviewer_thumb ||
            detail.interviewer_image,
          interviewer_toggle:
            merged.interviewer_toggle ?? detail.interviewer_toggle,
          guest_toggle: merged.guest_toggle ?? detail.guest_toggle,
        };
      }
    } catch {
      // keep merged so far
    }
  }

  return merged;
}

async function fetchPodcastDetailItem(id: string): Promise<PodcastApiItem | null> {
  let item: PodcastApiItem | null = null;

  try {
    const bySlug = await fetchPodcastBySlug(id);
    if (bySlug && (bySlug.title || bySlug.post_title)) {
      item = await hydratePodcastSeoFromDetail(bySlug, id);
    }
  } catch (error) {
    console.warn(
      `[podcasts] SEO detail failed for slug=${id}:`,
      error instanceof Error ? error.message : error,
    );
  }

  if (!item) {
    try {
      const byEncoded = await fetchPodcastByEncodedId(id);
      if (byEncoded && (byEncoded.title || byEncoded.post_title)) item = byEncoded;
    } catch {
      // not found / 400
    }
  }

  if (!item) {
    try {
      const fromHtml = await fetchPodcastDetailFromPagesHtml(id);
      if (fromHtml?.title) item = fromHtml;
    } catch (error) {
      console.warn(
        `[podcasts] Pages HTML detail failed for slug=${id}:`,
        error instanceof Error ? error.message : error,
      );
    }
  }

  if (!item) return null;

  // SEO often omits guests/interviewer — fill from auth admin / WP HTML.
  return mergePodcastPeopleFields(item, id);
}

/** My Stories view — load detail via get-detail-admin (auth required). */
export async function fetchPodcastDetailFromManagementInBrowser(
  id: string,
): Promise<DetailPageContent | null> {
  const routeId = id.split('?')[0]?.split('#')[0]?.trim() ?? '';
  if (!routeId || routeId === 'undefined' || routeId === 'null') return null;

  const token = readAuthToken();
  if (!token) return null;

  try {
    const item = await fetchPodcastAdminItem(routeId, token);
    if (!item) return null;
    return mapPodcastItemToDetailContent(item) ?? null;
  } catch (error) {
    console.error(
      `[podcasts] Management detail fetch failed for id=${id}:`,
      error,
    );
    return null;
  }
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
    const withCover = await overlayAuthPodcastCover(enriched, id);
    return mapListingItemToDetail(withCover, list.length ? list : [withCover]);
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
