'use client';

import {
  buildPodcastRestUrl,
  isPodcastApiConfigured,
  isPodcastChangeStatusFailed,
  normalizePodcastStatusCode,
  unwrapPodcastList,
  unwrapPodcastListResponse,
  resolvePodcastManagementListUrl,
  toPodcastApiStatusWire,
  toPodcastChangeStatusWire,
  PODCAST_MODERATION_PAGE_SIZE,
  PODCAST_MODERATION_STATUS,
  PODCAST_REST,
  type PodcastModerationStatusCode,
} from '@/lib/api/podcast-config';
import {
  EMPTY_MODERATION_KPI,
  EMPTY_MODERATION_KPI_WEEK,
} from '@/lib/moderation/kpi-normalize';
import { fetchAllPodcastListing } from '@/lib/api/podcasts';
import { podcastAuthHeadersFromToken, readAuthToken } from '@/lib/auth-token';
import {
  dedupePodcastApiItems,
  dedupePodcastModerationRows,
  collectPodcastListDedupeKeys,
  mapPodcastToModerationRow,
  mapPodcastsToModerationRows,
  podcastItemIdentityKeys,
} from '@/lib/mappers/podcast-to-moderation';
import { mapPodcastItemToDetailContent, resolvePodcastId } from '@/lib/mappers/podcast-to-ui';
import { firstString } from '@/lib/strings';
import type { PodcastApiItem, PodcastListPage } from '@/types/podcast';
import type { DetailPageContent } from '@/types/detail';
import type {
  ModerationKpiCounts,
  ModerationKpiWeekCounts,
  ModerationSubmissionRow,
} from '@/types/moderation';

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
  for (const key of ['message', 'error'] as const) {
    const value = root[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return fallback;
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

/** Clamp an unknown value to a non-negative integer count. */
function toCount(value: unknown): number {
  return Math.max(0, Math.floor(Number(value) || 0));
}

/**
 * Map one `{ approved, rejected, pending }` block from the podcast status-counts
 * API into the shared `{ pending, approved, rejected }` KPI shape.
 */
function normalizePodcastCountBlock(raw: unknown): ModerationKpiWeekCounts {
  if (!raw || typeof raw !== 'object') {
    return { ...EMPTY_MODERATION_KPI_WEEK };
  }
  const record = raw as Record<string, unknown>;
  return {
    pending: toCount(record.pending),
    approved: toCount(record.approved),
    rejected: toCount(record.rejected),
  };
}

/**
 * Parse the podcast-status-counts envelope into `ModerationKpiCounts`.
 * Shape: `{ status_code, success, data: { total_count, this_week_count } }`.
 * `this_week_count.from` / `.to` are supplied by the API and never computed here.
 */
export function normalizePodcastStatusCountsEnvelope(
  json: unknown,
): ModerationKpiCounts {
  const empty: ModerationKpiCounts = {
    ...EMPTY_MODERATION_KPI,
    this_week: { ...EMPTY_MODERATION_KPI_WEEK },
  };
  if (!json || typeof json !== 'object') return empty;

  const record = json as Record<string, unknown>;
  const statusCode = String(record.status_code ?? '200');
  if (statusCode !== '200') {
    const message =
      typeof record.message === 'string' && record.message.trim()
        ? record.message.trim()
        : 'Failed to fetch podcast status counts';
    throw new Error(message);
  }

  const data =
    record.data && typeof record.data === 'object'
      ? (record.data as Record<string, unknown>)
      : {};
  const total = normalizePodcastCountBlock(data.total_count);
  return {
    ...total,
    this_week: normalizePodcastCountBlock(data.this_week_count),
  };
}

/**
 * Podcast moderation KPI — GET /wp-json/mybpm/v1/podcast-status-counts.
 * Returns zero counts when the podcast API is not configured.
 */
export async function fetchPodcastModerationKpi(options?: {
  token?: string;
}): Promise<ModerationKpiCounts> {
  if (!isPodcastApiConfigured()) {
    return {
      ...EMPTY_MODERATION_KPI,
      this_week: { ...EMPTY_MODERATION_KPI_WEEK },
    };
  }

  const payload = await requestPodcastJson(PODCAST_REST.statusCounts, {
    token: options?.token,
  });

  return normalizePodcastStatusCountsEnvelope(payload);
}

async function listByStatus(
  status: PodcastModerationStatusCode,
  options?: { token?: string; pageSize?: number; maxPages?: number },
): Promise<PodcastApiItem[]> {
  const pageSize = options?.pageSize ?? PODCAST_MODERATION_PAGE_SIZE;
  const maxPages = options?.maxPages ?? 20;
  const all: PodcastApiItem[] = [];
  const seen = new Set<string>();

  for (let page = 1; page <= maxPages; page += 1) {
    const payload = await requestPodcastJson(PODCAST_REST.listPodcasts, {
      token: options?.token,
      query: {
        page,
        limit: pageSize,
        status: toPodcastApiStatusWire(status),
      },
    });
    const batch = unwrapPodcastList(payload);
    if (batch.length === 0) break;

    let added = 0;
    for (const item of batch) {
      const keys = collectPodcastListDedupeKeys(item);
      if (keys.length === 0) continue;
      if (keys.some((key) => seen.has(key))) continue;
      for (const key of keys) seen.add(key);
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

function resolveItemStatus(
  item: PodcastApiItem,
  bucket: PodcastModerationStatusCode,
): PodcastModerationStatusCode {
  return normalizePodcastStatusCode(item.status) ?? bucket;
}

function stampItemStatus(
  item: PodcastApiItem,
  bucket: PodcastModerationStatusCode,
): PodcastApiItem {
  const code = resolveItemStatus(item, bucket);
  return { ...item, status: String(code) };
}

/** Public AJAX catalog as approved rows when authenticated list-podcasts is unavailable. */
async function fetchApprovedPodcastsFromPublicListing(): Promise<
  ModerationSubmissionRow[]
> {
  const items = await fetchAllPodcastListing();
  return dedupePodcastModerationRows(
    mapPodcastsToModerationRows(
      items.map((item) => ({
        ...item,
        status: String(PODCAST_MODERATION_STATUS.published),
      })),
    ),
  );
}

function collectKeys(item: PodcastApiItem): string[] {
  return podcastItemIdentityKeys(item);
}

/**
 * My Stories — POST same-origin proxy with `{ page, offset }` (article parity).
 * Proxy forwards to WordPress GET list-podcasts?page=&limit=.
 */
export type FetchPodcastManagementListOptions = {
  token?: string;
  page?: number;
  pageSize?: number;
  status?: PodcastModerationStatusCode;
  statuses?: PodcastModerationStatusCode[];
  category_name?: string;
  category_names?: string[];
  from_date?: string;
  to_date?: string;
};

export async function fetchPodcastManagementList(
  options?: FetchPodcastManagementListOptions,
): Promise<PodcastListPage> {
  const token = readPodcastToken(options?.token);
  const page = options?.page ?? 1;
  const limit = options?.pageSize ?? 10;
  const empty = {
    items: [] as PodcastApiItem[],
    total: 0,
    page,
    limit,
    totalPages: 1,
  };

  if (!token) {
    return empty;
  }

  const body: Record<string, number | string | number[] | string[]> = {
    page,
    offset: limit,
  };
  if (options?.status !== undefined) {
    body.status = toPodcastApiStatusWire(options.status);
  }
  if (options?.statuses && options.statuses.length > 0) {
    body.statuses = options.statuses.map((code) =>
      toPodcastApiStatusWire(code as PodcastModerationStatusCode),
    );
  }
  if (options?.category_name?.trim()) {
    body.category_name = options.category_name.trim();
  }
  if (options?.category_names && options.category_names.length > 0) {
    body.category_names = options.category_names;
  }
  if (options?.from_date?.trim()) {
    body.from_date = options.from_date.trim();
  }
  if (options?.to_date?.trim()) {
    body.to_date = options.to_date.trim();
  }

  try {
    const response = await fetch(resolvePodcastManagementListUrl(), {
      method: 'POST',
      cache: 'no-store',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...podcastAuthHeadersFromToken(token),
      },
      body: JSON.stringify(body),
    });
    const payload = (await response.json().catch(() => null)) as unknown;

    if (!response.ok) {
      throw new Error(
        extractApiMessage(
          payload,
          `Podcast list request failed (${response.status})`,
        ),
      );
    }

    const parsed = unwrapPodcastListResponse(payload, { page, limit });
    return {
      ...parsed,
      items: dedupePodcastApiItems(parsed.items),
    };
  } catch (error) {
    if (!isPodcastAuthFailure(error)) throw error;
    console.warn(
      '[podcasts] list-podcasts auth failed for management; returning empty list:',
      error instanceof Error ? error.message : error,
    );
  }

  return empty;
}

/** @deprecated Use fetchPodcastManagementList — returns items only for legacy callers. */
export async function fetchPodcastManagementItems(options?: {
  token?: string;
  pageSize?: number;
  statuses?: PodcastModerationStatusCode[];
}): Promise<PodcastApiItem[]> {
  const status =
    options?.statuses?.length === 1 ? options.statuses[0] : undefined;
  const result = await fetchPodcastManagementList({
    token: options?.token,
    page: 1,
    pageSize: options?.pageSize,
    status,
  });
  return result.items;
}

async function loadExclusivePodcastQueues(options?: {
  token?: string;
  pageSize?: number;
}): Promise<{
  pending: ModerationSubmissionRow[];
  approved: ModerationSubmissionRow[];
}> {
  const settled = await Promise.allSettled([
    listByStatus(PODCAST_MODERATION_STATUS.published, options),
    listByStatus(PODCAST_MODERATION_STATUS.pending, options),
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
    approvedItems.push(
      stampItemStatus(item, PODCAST_MODERATION_STATUS.published),
    );
  }

  const pendingItems: PodcastApiItem[] = [];
  const pendingKeys = new Set<string>();

  for (const item of inactiveItems) {
    const keys = collectKeys(item);
    if (keys.some((key) => approvedKeys.has(key))) continue;
    if (keys.some((key) => pendingKeys.has(key))) continue;
    for (const key of keys) pendingKeys.add(key);
    pendingItems.push(stampItemStatus(item, PODCAST_MODERATION_STATUS.pending));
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

  const stamped: PodcastApiItem = {
    ...item,
    status:
      item.status ||
      (options?.queueOverride === 'approved'
        ? String(PODCAST_MODERATION_STATUS.published)
        : options?.queueOverride === 'pending'
          ? String(PODCAST_MODERATION_STATUS.pending)
          : item.status),
  };

  const content = mapPodcastItemToDetailContent(stamped);
  const meta = mapPodcastToModerationRow(stamped, options?.queueOverride);
  return content && meta ? { content, meta } : null;
}

export async function changePodcastModerationStatus(params: {
  postId: string;
  status: PodcastModerationStatusCode;
  token?: string;
}): Promise<void> {
  const payload = await requestPodcastJson(PODCAST_REST.changePodcastStatus, {
    token: params.token,
    method: 'POST',
    body: {
      post_id: params.postId,
      status: toPodcastChangeStatusWire(params.status),
    },
  });

  if (isPodcastChangeStatusFailed(payload)) {
    throw new Error(
      extractApiMessage(payload, 'Failed to change podcast status'),
    );
  }
}
