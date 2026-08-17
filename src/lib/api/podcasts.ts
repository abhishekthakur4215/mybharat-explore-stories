import {
  COMMON_CDN_BASE_URL,
  PODCAST_CDN_BASE_URL as SHARED_PODCAST_CDN_BASE_URL,
} from '@/constants/constants';
import { fetchWithTimeout } from '@/lib/fetch-with-timeout';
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

// --- Config ---

/**
 * Config for public Podcasts of Young India APIs (read-only).
 * Same layered pattern as blogs: CDN base → listing URL, never hardcode in components.
 * Admin create/update/upload curls are intentionally not wired here.
 *
 * IMPORTANT: homepage listing runs on the **server**. Prefer `PODCAST_API_BASE_URL`
 * (no NEXT_PUBLIC_) so Docker/runtime env works after deploy. `NEXT_PUBLIC_*` is
 * baked at `next build` — runtime-only NEXT_PUBLIC on beta will NOT update the bundle.
 */

const DEFAULT_PODCAST_API_BASE = 'https://wp-podcasts.mybharats.in';

function firstNonEmpty(...values: Array<string | undefined>): string {
  for (const value of values) {
    const trimmed = value?.trim();
    if (trimmed) return trimmed;
  }
  return '';
}

/**
 * Resolve WordPress origin at call time (runtime-safe for server fetches).
 * Do NOT fall back to NEXT_PUBLIC_YUVA_BASE_URL / platform host — that is the
 * yuva site (e.g. yuva-beta.mybharats.in), not the podcast WordPress plugin host.
 * Wrong fallback caused browser AJAX to hit `/wp-admin/admin-ajax.php` on yuva
 * and return empty → static “My Journey” cards stayed on beta.
 */
export function resolvePodcastApiBase(): string {
  return firstNonEmpty(
    process.env.PODCAST_API_BASE_URL,
    process.env.NEXT_PUBLIC_PODCAST_API_BASE_URL,
    DEFAULT_PODCAST_API_BASE,
  ).replace(/\/$/, '');
}

/** @deprecated Prefer `resolvePodcastApiBase()` for server fetches. */
export const PODCAST_API_BASE = resolvePodcastApiBase();

/** Live WordPress / CDN hosts used by mybharat.gov.in/pages/podcasts/ */
const PODCAST_CDN_BASE_RAW =
  SHARED_PODCAST_CDN_BASE_URL ||
  COMMON_CDN_BASE_URL ||
  'https://cdn-wp.mybharats.in';

export const PODCAST_CDN_BASE = PODCAST_CDN_BASE_RAW.replace(/\/$/, '');

/**
 * Default CDN listing path (blogs-style).
 * Prefer setting only NEXT_PUBLIC_PODCAST_CDN_BASE_URL; full URL is composed here.
 */
export const PODCAST_LISTING_PATH =
  process.env.NEXT_PUBLIC_PODCAST_LISTING_PATH?.trim() ||
  '/podcast/wp-content/uploads/podcast_listing.json';

/**
 * Full listing URL — optional override, otherwise CDN base + path (same as blogs).
 * When the JSON file is not published yet, fetch falls through to API / public AJAX.
 */
export const PODCAST_LISTING_URL =
  process.env.NEXT_PUBLIC_PODCAST_LISTING_URL?.trim() ||
  `${PODCAST_CDN_BASE}${PODCAST_LISTING_PATH}`;

/** Server-only token for `list-podcasts` (auth required by plugin). */
export const PODCAST_API_TOKEN = process.env.PODCAST_API_TOKEN?.trim() || '';

export const PODCAST_REVALIDATE_SECONDS = Number(
  process.env.PODCAST_REVALIDATE_SECONDS ?? 300,
);

export const PODCAST_SECTION_LIMIT = Number(
  process.env.PODCAST_SECTION_LIMIT ?? 6,
);

/**
 * Over-fetch multiplier for homepage carousel candidates so detail filtering
 * can still fill `PODCAST_SECTION_LIMIT` after dropping missing-detail rows.
 */
export const PODCAST_CANDIDATE_MULTIPLIER = Number(
  process.env.PODCAST_CANDIDATE_MULTIPLIER ?? 3,
);

export const PODCAST_FALLBACK_IMAGE = '/images/podcasts/podcast-1.jpg';

export const PODCAST_DESCRIPTION_MAX_LENGTH = 160;

/**
 * In-app path for Next.js `Link` (do NOT include `basePath` — Next adds
 * `/success-stories` automatically). Wrong pattern caused
 * `/success-stories/success-stories/podcasts/...` on beta.
 */
export const PODCAST_DETAIL_PATH_PATTERN =
  process.env.NEXT_PUBLIC_PODCAST_DETAIL_PATH_PATTERN?.trim() ||
  '/podcasts/{id}';

export const PODCAST_REST = {
  getPodcast: '/wp-json/mybpm/v1/get-podcast',
  getPodcastAdmin: '/wp-json/mybpm/v1/get-detail-admin',
  getPodcastSeo: '/wp-json/mybpm/v1/get-podcast-detail-seo',
  listPodcasts: '/wp-json/mybpm/v1/list-podcasts',
  changePodcastStatus: '/wp-json/mybpm/v1/change-podcast-status',
  /** Public load-more used by the live podcasts page (no token). */
  loadMoreAjax: '/wp-admin/admin-ajax.php',
} as const;

export const PODCAST_MODERATION_STATUS = {
  active: 'active',
  inactive: 'inactive',
  draft: 'draft',
} as const;

export const PODCAST_MODERATION_PAGE_SIZE = Number(
  process.env.NEXT_PUBLIC_PODCAST_MODERATION_PAGE_SIZE ?? 100,
);

export function isPodcastApiConfigured(): boolean {
  return Boolean(resolvePodcastApiBase());
}

export function getPodcastCdnHostname(): string {
  try {
    return new URL(PODCAST_CDN_BASE).hostname;
  } catch {
    return 'cdn-wp.mybharats.in';
  }
}

export function getPodcastApiHostname(): string | null {
  const base = resolvePodcastApiBase();
  if (!base) return null;
  try {
    return new URL(base).hostname;
  } catch {
    return null;
  }
}

/**
 * YouTube `sddefault` / `hqdefault` / `mqdefault` / `default` are 4:3 frames with
 * letterboxed 16:9 content (black bars). Prefer `maxresdefault` (1280×720) so
 * detail covers and carousel cards fill without bars.
 */
function preferYouTubeMaxResThumbnail(url: string): string {
  return url.replace(
    /((?:img\.youtube\.com|i\.ytimg\.com)\/vi\/[^/]+)\/(?:default|mqdefault|hqdefault|sddefault)(\.jpg)/i,
    '$1/maxresdefault$2',
  );
}

export function buildPodcastMediaUrl(
  path: string,
  fallback = PODCAST_FALLBACK_IMAGE,
): string {
  if (!path) return fallback;
  if (path.startsWith('http://') || path.startsWith('https://')) {
    return preferYouTubeMaxResThumbnail(path);
  }

  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${PODCAST_CDN_BASE}${normalized}`;
}

export function buildPodcastDetailHref(id: string): string {
  const pattern = PODCAST_DETAIL_PATH_PATTERN.replace(
    /^\/success-stories(?=\/)/,
    '',
  );
  return pattern.replace('{id}', encodeURIComponent(id));
}

export function buildPodcastRestUrl(
  path: string,
  query?: Record<string, string | number | undefined>,
): string {
  const base = resolvePodcastApiBase();
  if (!base) {
    throw new Error('PODCAST_API_BASE_URL is not configured');
  }

  const url = new URL(`${base}${path}`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === '') continue;
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

// --- Parse helpers ---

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
 * Shared by server SSR and browser fallback (no Node-only APIs).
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
        ? `https://img.youtube.com/vi/${youtubeId}/maxresdefault.jpg`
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

// --- Server API ---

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
    // Listing only for homepage strip — detail SEO fan-out is slow and often
    // fails from locked-down Docker (empty section → static fallback).
    const items = await loadApiPodcastItems(PODCAST_SECTION_LIMIT);
    const mapped = mapPodcastItemsToEpisodes(items);
    if (mapped.length) {
      return mapped.slice(0, PODCAST_SECTION_LIMIT);
    }
  } catch (error) {
    console.error('[podcasts] Failed to load listing:', error);
  }

  // Static design fallback — client PodcastsSection will try browser AJAX next.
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

// --- Browser ---

/**
 * Browser-side podcast listing + detail (public WP APIs).
 * Used when SSR cannot reach WordPress (common in locked-down beta Docker),
 * but the user's browser can. WP responds with Access-Control-Allow-Origin: *.
 */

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
