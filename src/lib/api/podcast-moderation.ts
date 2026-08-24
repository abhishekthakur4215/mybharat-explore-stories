'use client';

import { buildPodcastRestUrl, unwrapPodcastList, PODCAST_MODERATION_PAGE_SIZE, PODCAST_MODERATION_STATUS, PODCAST_REST } from '@/lib/api/podcast-config';
import { fetchAllPodcastListing } from '@/lib/api/podcasts';
import {
  extractPodcastCategoryMarker,
  fetchPodcastAdminItem,
} from '@/lib/api/podcast-write';
import { podcastAuthHeadersFromToken, readAuthToken } from '@/lib/auth-token';
import {
  dedupePodcastApiItems,
  dedupePodcastModerationRows,
  mapPodcastToModerationRow,
  mapPodcastsToModerationRows,
  podcastItemIdentityKeys,
} from '@/lib/mappers/podcast-to-moderation';
import { mapPodcastItemToDetailContent, resolvePodcastId } from '@/lib/mappers/podcast-to-ui';
import { firstString } from '@/lib/strings';
import type { PodcastApiItem } from '@/types/podcast';
import type { DetailPageContent } from '@/types/detail';
import type { ModerationSubmissionRow } from '@/types/moderation';

export { PODCAST_MODERATION_PAGE_SIZE, PODCAST_MODERATION_STATUS } from '@/lib/api/podcast-config';

export type PodcastModerationQueue = 'pending' | 'approved';

function readPodcastToken(explicit?: string): string {
  return readAuthToken(explicit);
}

function unwrapPodcastDetail(payload: unknown): PodcastApiItem | null {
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
    if (candidate && typeof candidate === 'object' && !Array.isArray(candidate)) {
      const item = candidate as PodcastApiItem;
      if (item.title || item.post_title) return item;
    }
  }
  return null;
}

function extractApiMessage(payload: unknown, fallback: string): string {
  if (!payload || typeof payload !== 'object') return fallback;
  const root = payload as Record<string, unknown>;
  const message = root.message;
  return typeof message === 'string' && message.trim()
    ? message.trim()
    : fallback;
}

async function requestPodcastJson(
  path: string,
  options: {
    token?: string;
    method?: 'GET' | 'POST';
    query?: Record<string, string | number | undefined>;
    body?: Record<string, unknown>;
  } = {},
): Promise<unknown> {
  const token = readPodcastToken(options.token);
  if (!token) {
    throw new Error(
      'Podcast moderation token is missing. Please sign in again so cookie `token` is available.',
    );
  }

  const method = options.method ?? 'GET';
  const response = await fetch(buildPodcastRestUrl(path, options.query), {
    method,
    cache: 'no-store',
    headers: {
      Accept: 'application/json',
      ...podcastAuthHeadersFromToken(token),
      ...(method === 'POST' ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(method === 'POST' && options.body
      ? { body: JSON.stringify(options.body) }
      : {}),
  });
  const payload = (await response.json().catch(() => null)) as unknown;

  if (!response.ok) {
    throw new Error(
      extractApiMessage(
        payload,
        `Podcast moderation request failed (${response.status})`,
      ),
    );
  }
  return payload;
}

async function listByStatus(
  status: string,
  options?: { token?: string; pageSize?: number },
): Promise<PodcastApiItem[]> {
  const pageSize = options?.pageSize ?? PODCAST_MODERATION_PAGE_SIZE;
  const all: PodcastApiItem[] = [];
  const seen = new Set<string>();
  const maxPages = 20;

  for (let page = 1; page <= maxPages; page += 1) {
    const payload = await requestPodcastJson(PODCAST_REST.listPodcasts, {
      token: options?.token,
      query: {
        page,
        limit: pageSize,
        status,
      },
    });
    const batch = unwrapPodcastList(payload);
    if (batch.length === 0) break;

    let added = 0;
    for (const item of batch) {
      const keys = podcastItemIdentityKeys(item);
      if (keys.length > 0 && keys.some((key) => seen.has(key))) continue;
      if (keys.length === 0) {
        const fallback =
          firstString(item.encoded_id, item.slug, item.post_id, item.id) ||
          titleKey(item);
        if (!fallback || seen.has(fallback)) continue;
        seen.add(fallback);
      } else {
        for (const key of keys) seen.add(key);
      }
      all.push(item);
      added += 1;
    }

    if (added === 0 || batch.length < pageSize) break;
  }

  return all;
}

function isPodcastAuthFailure(error: unknown): boolean {
  const message =
    error instanceof Error ? error.message : String(error ?? '');
  return /signature verification failed|rest_no_route|unauthorized|401|403|token/i.test(
    message,
  );
}

/** Public AJAX catalog as approved rows when authenticated list-podcasts is unavailable. */
async function fetchApprovedPodcastsFromPublicListing(): Promise<
  ModerationSubmissionRow[]
> {
  const items = await fetchAllPodcastListing();
  return dedupePodcastModerationRows(
    mapPodcastsToModerationRows(
      items.map((item) => ({ ...item, status: 'active' })),
    ),
  );
}

function hasEngagementCount(
  ...candidates: Array<string | number | null | undefined>
): boolean {
  return candidates.some((value) => {
    if (value === null || value === undefined) return false;
    return String(value).trim() !== '';
  });
}

/**
 * list-podcasts often omits category/author/numeric id/views. Fill gaps from
 * get-detail-admin (and description category marker) when needed.
 */
async function enrichPodcastListItems(
  items: PodcastApiItem[],
  options?: { token?: string },
): Promise<PodcastApiItem[]> {
  return Promise.all(
    items.map(async (item) => {
      const hasCategory =
        Boolean(item.categories?.[0]?.trim()) ||
        Boolean(item.interviewer_designation?.trim());
      const hasAuthor = Boolean(
        firstString(
          item.author_name,
          item.author,
          item.created_by,
          item.interviewer_name,
        ),
      );
      const hasNumericId = /^\d+$/.test(String(item.post_id ?? item.id ?? ''));
      const hasViews = hasEngagementCount(
        item.views,
        item.view_count,
        item.views_count,
      );
      if (hasCategory && hasAuthor && hasNumericId && hasViews) return item;

      const routeId = resolvePodcastId(item);
      if (!routeId) return item;

      try {
        const detail = await fetchPodcastAdminItem(routeId, options?.token);
        if (!detail) return item;

        const markerCategory = extractPodcastCategoryMarker(
          firstString(detail.description, detail.post_content, detail.content),
        );
        const category =
          detail.categories?.[0]?.trim() ||
          markerCategory ||
          detail.interviewer_designation?.trim() ||
          item.interviewer_designation?.trim() ||
          '';

        return {
          ...item,
          ...detail,
          status: item.status || detail.status,
          post_id: detail.id ?? detail.post_id ?? item.post_id,
          encoded_id:
            detail.encoded_id ||
            item.encoded_id ||
            (typeof item.id === 'string' ? item.id : undefined),
          interviewer_name:
            item.interviewer_name?.trim() ||
            detail.interviewer_name?.trim() ||
            '',
          interviewer_designation:
            item.interviewer_designation?.trim() ||
            detail.interviewer_designation?.trim() ||
            category ||
            '',
          categories: item.categories?.length
            ? item.categories
            : category
              ? [category]
              : detail.categories,
          publish_date: firstString(
            item.publish_date,
            detail.publish_date,
            detail.published_date,
            detail.posted_date,
          ),
          guests: item.guests?.length ? item.guests : detail.guests,
          views:
            item.views ??
            item.view_count ??
            item.views_count ??
            detail.views ??
            detail.view_count ??
            detail.views_count,
          likes:
            item.likes ??
            item.like_count ??
            item.likes_count ??
            detail.likes ??
            detail.like_count ??
            detail.likes_count,
        };
      } catch {
        return item;
      }
    }),
  );
}

function titleKeyForItem(item: PodcastApiItem): string {
  return firstString(item.title, item.post_title)
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

/** Public AJAX cards include view counts that list-podcasts often omits. */
async function overlayPublicListingEngagement(
  items: PodcastApiItem[],
): Promise<PodcastApiItem[]> {
  if (!items.length) return items;

  const needsOverlay = items.some(
    (item) =>
      !hasEngagementCount(item.views, item.view_count, item.views_count),
  );
  if (!needsOverlay) return items;

  const publicList = await fetchAllPodcastListing().catch(
    () => [] as PodcastApiItem[],
  );
  if (!publicList.length) return items;

  return items.map((item) => {
    if (hasEngagementCount(item.views, item.view_count, item.views_count)) {
      return item;
    }
    const id = resolvePodcastId(item);
    const title = titleKeyForItem(item);
    const hit =
      publicList.find((entry) => resolvePodcastId(entry) === id) ||
      (title
        ? publicList.find((entry) => titleKeyForItem(entry) === title)
        : undefined);
    if (!hit) return item;
    return {
      ...item,
      slug: item.slug || hit.slug,
      views: item.views ?? hit.views,
      likes: item.likes ?? hit.likes,
    };
  });
}

/**
 * My Stories / management table — prefer authenticated list-podcasts,
 * fall back to full public AJAX catalog only when auth list is unavailable.
 */
export async function fetchPodcastManagementItems(options?: {
  token?: string;
  pageSize?: number;
}): Promise<PodcastApiItem[]> {
  const token = readPodcastToken(options?.token);
  if (!token) {
    // My Stories must only show the logged-in user's own podcasts.
    // No token means not authenticated — return empty list.
    return [];
  }

  try {
    // Prefer published, then rejected, then pending, then draft when the same
    // podcast still appears in more than one list-podcasts status bucket.
    const settled = await Promise.allSettled([
      listByStatus(PODCAST_MODERATION_STATUS.active, options),
      listByStatus(PODCAST_MODERATION_STATUS.rejected, options),
      listByStatus(PODCAST_MODERATION_STATUS.inactive, options),
      listByStatus(PODCAST_MODERATION_STATUS.draft, options),
    ]);
    const items: PodcastApiItem[] = [];
    const seen = new Set<string>();
    const buckets = [
      PODCAST_MODERATION_STATUS.active,
      PODCAST_MODERATION_STATUS.rejected,
      PODCAST_MODERATION_STATUS.inactive,
      PODCAST_MODERATION_STATUS.draft,
    ] as const;
    let anyFulfilled = false;
    for (let index = 0; index < settled.length; index += 1) {
      const result = settled[index];
      const bucket = buckets[index];
      if (result.status !== 'fulfilled') continue;
      anyFulfilled = true;
      for (const item of result.value) {
        const keys = podcastItemIdentityKeys(item);
        if (keys.length > 0 && keys.some((key) => seen.has(key))) continue;
        if (keys.length === 0) {
          const fallback =
            firstString(item.encoded_id, item.slug, item.post_id, item.id) ||
            titleKey(item);
          if (!fallback || seen.has(fallback)) continue;
          seen.add(fallback);
        } else {
          for (const key of keys) seen.add(key);
        }
        items.push({ ...item, status: bucket });
      }
    }
    // Auth worked (even if every bucket is empty) — do not mix in public catalog rows.
    if (anyFulfilled) {
      const enriched = await enrichPodcastListItems(items, options);
      // Enrichment fills encoded_id / post_id, which can reveal cross-bucket duplicates
      // that only shared a slug or numeric id after detail fetch.
      const deduped = dedupePodcastApiItems(enriched);
      return overlayPublicListingEngagement(deduped);
    }
    const first = settled[0];
    if (first.status === 'rejected') throw first.reason;
  } catch (error) {
    if (!isPodcastAuthFailure(error)) throw error;
    // Auth failure — do NOT fall back to the public catalog, which would expose
    // all platform podcasts instead of only this user's own content.
    console.warn(
      '[podcasts] list-podcasts auth failed for management; returning empty list:',
      error instanceof Error ? error.message : error,
    );
  }

  // Return empty list — My Stories must never show other users' podcasts.
  return [];
}

function titleKey(item: PodcastApiItem): string {
  return titleKeyForItem(item);
}

function collectKeys(item: PodcastApiItem): string[] {
  const keys = podcastItemIdentityKeys(item);
  return keys;
}

async function loadExclusivePodcastQueues(options?: {
  token?: string;
  pageSize?: number;
}): Promise<{
  pending: ModerationSubmissionRow[];
  approved: ModerationSubmissionRow[];
}> {
  const settled = await Promise.allSettled([
    listByStatus(PODCAST_MODERATION_STATUS.active, options),
    listByStatus(PODCAST_MODERATION_STATUS.inactive, options),
  ]);

  const failures = settled.filter((result) => result.status === 'rejected');
  if (failures.length === settled.length && failures.length > 0) {
    const first = failures[0];
    if (first.status === 'rejected') {
      throw first.reason;
    }
  }

  const activeItems =
    settled[0].status === 'fulfilled' ? settled[0].value : [];
  const inactiveItems =
    settled[1].status === 'fulfilled' ? settled[1].value : [];

  const approvedKeys = new Set<string>();
  const approvedItems: PodcastApiItem[] = [];

  for (const item of activeItems) {
    const keys = collectKeys(item);
    if (keys.some((key) => approvedKeys.has(key))) continue;
    for (const key of keys) approvedKeys.add(key);
    approvedItems.push({ ...item, status: 'active' });
  }

  const pendingItems: PodcastApiItem[] = [];
  const pendingKeys = new Set<string>();

  for (const [bucketStatus, items] of [
    [PODCAST_MODERATION_STATUS.inactive, inactiveItems],
  ] as const) {
    for (const item of items) {
      const keys = collectKeys(item);
      if (keys.some((key) => approvedKeys.has(key))) continue;
      if (keys.some((key) => pendingKeys.has(key))) continue;
      for (const key of keys) pendingKeys.add(key);
      pendingItems.push({
        ...item,
        status: item.status?.trim() ? item.status : bucketStatus,
      });
    }
  }

  return {
    approved: dedupePodcastModerationRows(
      mapPodcastsToModerationRows(approvedItems, 'approved'),
    ),
    pending: dedupePodcastModerationRows(
      mapPodcastsToModerationRows(pendingItems, 'pending'),
    ),
  };
}

export async function fetchPodcastModerationRows(
  queue: PodcastModerationQueue,
  options?: { token?: string; pageSize?: number },
): Promise<ModerationSubmissionRow[]> {
  const token = readPodcastToken(options?.token);
  if (!token) {
    throw new Error(
      'Podcast moderation token is missing. Please sign in again so cookie `token` is available.',
    );
  }

  try {
    const buckets = await loadExclusivePodcastQueues(options);
    return queue === 'approved' ? buckets.approved : buckets.pending;
  } catch (error) {
    if (queue === 'approved' && isPodcastAuthFailure(error)) {
      console.warn(
        '[podcasts] Authenticated list-podcasts failed; falling back to public catalog for approved queue:',
        error instanceof Error ? error.message : error,
      );
      return fetchApprovedPodcastsFromPublicListing();
    }

    const message =
      error instanceof Error ? error.message : 'Failed to load podcasts';
    if (/signature verification failed/i.test(message)) {
      throw new Error(
        'Signature verification failed: WordPress podcast API rejected the portal token. Backend must align JWT secret between api-beta and wp-beta (list-podcasts).',
      );
    }
    throw error;
  }
}

export async function fetchPodcastModerationDetail(
  podcastId: string,
  options?: {
    token?: string;
    queueOverride?: PodcastModerationQueue;
  },
): Promise<{
  content: DetailPageContent;
  meta: ModerationSubmissionRow;
} | null> {
  const payload = await requestPodcastJson(PODCAST_REST.getPodcastAdmin, {
    token: options?.token,
    query: {
      encoded_id: podcastId,
      podcast_id: podcastId,
      post_id: podcastId,
    },
  });
  const item = unwrapPodcastDetail(payload);
  if (!item) return null;

  // get-detail-admin omits status — stamp from the queue the moderator opened.
  const stamped: PodcastApiItem = {
    ...item,
    status:
      item.status ||
      (options?.queueOverride === 'approved'
        ? PODCAST_MODERATION_STATUS.active
        : options?.queueOverride === 'pending'
          ? PODCAST_MODERATION_STATUS.inactive
          : item.status),
  };

  const content = mapPodcastItemToDetailContent(stamped);
  const meta = mapPodcastToModerationRow(stamped, options?.queueOverride);
  return content && meta ? { content, meta } : null;
}

export async function changePodcastModerationStatus(params: {
  postId: string;
  status: 'active' | 'inactive' | 'draft';
  token?: string;
}): Promise<void> {
  const payload = await requestPodcastJson(PODCAST_REST.changePodcastStatus, {
    token: params.token,
    method: 'POST',
    body: {
      post_id: params.postId,
      status: params.status,
    },
  });

  if (
    payload &&
    typeof payload === 'object' &&
    'success' in payload &&
    (payload as { success?: boolean }).success === false
  ) {
    throw new Error(
      extractApiMessage(payload, 'Failed to change podcast status'),
    );
  }
}
