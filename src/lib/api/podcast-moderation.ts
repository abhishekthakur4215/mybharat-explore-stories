'use client';

import {
  PODCAST_MODERATION_PAGE_SIZE,
  PODCAST_MODERATION_STATUS,
  PODCAST_REST,
  buildPodcastRestUrl,
} from '@/lib/api/podcasts';
import { unwrapPodcastList } from '@/lib/api/podcasts';
import { authHeadersFromToken, readAuthToken } from '@/lib/auth-token';
import { fetchWithTimeout } from '@/lib/fetch-with-timeout';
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
  const response = await fetchWithTimeout(buildPodcastRestUrl(path, options.query), {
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
  const payload = await requestPodcastJson(PODCAST_REST.listPodcasts, {
    token: options?.token,
    query: {
      page: 1,
      limit: options?.pageSize ?? PODCAST_MODERATION_PAGE_SIZE,
      status,
    },
  });
  return unwrapPodcastList(payload);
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

/**
 * Fetch active + inactive + draft once, then place each podcast in exactly one
 * queue: active wins → approved; otherwise inactive/draft → pending.
 */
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
      // Already published/active → approved only, never pending.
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

  const buckets = await loadExclusivePodcastQueues(options);
  return queue === 'approved' ? buckets.approved : buckets.pending;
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
