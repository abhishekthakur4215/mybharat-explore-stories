'use client';

import { buildPodcastRestUrl, unwrapPodcastList, PODCAST_MODERATION_PAGE_SIZE, PODCAST_MODERATION_STATUS, PODCAST_REST } from '@/lib/api/podcast-config';
import { fetchAllPodcastListing } from '@/lib/api/podcasts';
import { authHeadersFromToken, readAuthToken } from '@/lib/auth-token';
import {
  dedupePodcastModerationRows,
  mapPodcastToModerationRow,
  mapPodcastsToModerationRows,
  podcastItemIdentityKeys,
} from '@/lib/mappers/podcast-to-moderation';
import { mapPodcastItemToDetailContent } from '@/lib/mappers/podcast-to-ui';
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
      ...authHeadersFromToken(token),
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
      const id = firstString(
        item.encoded_id,
        item.slug,
        item.post_id,
        item.id,
      );
      const key = id || titleKey(item);
      if (!key || seen.has(key)) continue;
      seen.add(key);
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

/**
 * My Stories / management table — prefer authenticated list-podcasts,
 * fall back to full public AJAX catalog so the list is never truncated to page 1.
 */
export async function fetchPodcastManagementItems(options?: {
  token?: string;
  pageSize?: number;
}): Promise<PodcastApiItem[]> {
  const token = readPodcastToken(options?.token);
  if (token) {
    try {
      const settled = await Promise.allSettled([
        listByStatus(PODCAST_MODERATION_STATUS.active, options),
        listByStatus(PODCAST_MODERATION_STATUS.inactive, options),
        listByStatus(PODCAST_MODERATION_STATUS.draft, options),
      ]);
      const items: PodcastApiItem[] = [];
      const seen = new Set<string>();
      for (const result of settled) {
        if (result.status !== 'fulfilled') continue;
        for (const item of result.value) {
          const key =
            firstString(item.encoded_id, item.slug, item.post_id, item.id) ||
            titleKey(item);
          if (!key || seen.has(key)) continue;
          seen.add(key);
          items.push(item);
        }
      }
      if (items.length > 0) return items;
      if (settled.every((result) => result.status === 'rejected')) {
        const first = settled[0];
        if (first.status === 'rejected') throw first.reason;
      }
    } catch (error) {
      if (!isPodcastAuthFailure(error)) throw error;
      console.warn(
        '[podcasts] list-podcasts unavailable for management; using public catalog:',
        error instanceof Error ? error.message : error,
      );
    }
  }

  return fetchAllPodcastListing();
}

function titleKey(item: PodcastApiItem): string {
  return firstString(item.title, item.post_title)
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function collectKeys(item: PodcastApiItem): string[] {
  const keys = podcastItemIdentityKeys(item);
  const title = titleKey(item);
  if (title) keys.push(`title:${title}`);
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
    listByStatus(PODCAST_MODERATION_STATUS.draft, options),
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
  const draftItems =
    settled[2].status === 'fulfilled' ? settled[2].value : [];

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
    [PODCAST_MODERATION_STATUS.draft, draftItems],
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
      mapPodcastsToModerationRows(approvedItems),
    ),
    pending: dedupePodcastModerationRows(
      mapPodcastsToModerationRows(pendingItems),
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
  options?: { token?: string },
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

  const content = mapPodcastItemToDetailContent(item);
  const meta = mapPodcastToModerationRow(item);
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
