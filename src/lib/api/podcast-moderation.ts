'use client';

import Cookies from 'js-cookie';

import {
  PODCAST_MODERATION_PAGE_SIZE,
  PODCAST_MODERATION_STATUS,
  PODCAST_REST,
  buildPodcastRestUrl,
} from '@/lib/api/podcast-config';
import {
  mapPodcastToModerationRow,
  mapPodcastsToModerationRows,
} from '@/lib/mappers/podcast-to-moderation';
import { mapPodcastItemToDetailContent } from '@/lib/mappers/podcast-to-ui';
import type { PodcastApiItem, PodcastListingResponse } from '@/types/podcast';
import type { DetailPageContent } from '@/types/detail';
import type { ModerationSubmissionRow } from '@/types/moderation';

export type PodcastModerationQueue = 'pending' | 'approved';

function readPodcastToken(explicit?: string): string {
  return explicit?.trim() || Cookies.get('token')?.trim() || '';
}

function unwrapPodcastList(payload: unknown): PodcastApiItem[] {
  if (!payload) return [];
  if (Array.isArray(payload)) return payload as PodcastApiItem[];

  const root = payload as PodcastListingResponse;
  if (Array.isArray(root.podcasts)) return root.podcasts;
  if (Array.isArray(root.items)) return root.items;
  if (Array.isArray(root.results)) return root.results;
  if (Array.isArray(root.data)) return root.data;
  if (root.data && typeof root.data === 'object') {
    if (Array.isArray(root.data.podcasts)) return root.data.podcasts;
    if (Array.isArray(root.data.items)) return root.data.items;
  }
  return [];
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
      Authorization: `Bearer ${token}`,
      token,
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
  return unwrapPodcastList(payload).map((item) => ({ ...item, status }));
}

export async function fetchPodcastModerationRows(
  queue: PodcastModerationQueue,
  options?: { token?: string; pageSize?: number },
): Promise<ModerationSubmissionRow[]> {
  const statuses =
    queue === 'approved'
      ? [PODCAST_MODERATION_STATUS.active]
      : [
          PODCAST_MODERATION_STATUS.inactive,
          PODCAST_MODERATION_STATUS.draft,
        ];

  const groups = await Promise.all(
    statuses.map((status) => listByStatus(status, options)),
  );
  const seen = new Set<string>();

  return mapPodcastsToModerationRows(groups.flat()).filter((row) => {
    if (seen.has(row.id)) return false;
    seen.add(row.id);
    return row.queue === queue;
  });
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
