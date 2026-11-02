'use client';

import {
  buildPodcastRestUrl,
  isPodcastApiConfigured,
  isPodcastChangeStatusFailed,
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
} from '@/lib/mappers/podcast-to-moderation';
import { mapPodcastItemToDetailContent, resolvePodcastId } from '@/lib/mappers/podcast-to-ui';
import type { PodcastModerationListFilters } from '@/lib/filters/moderation-to-api';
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

function assignPodcastFilter(
  body: Record<string, unknown>,
  key: string,
  value: string | string[] | undefined,
): void {
  if (Array.isArray(value)) {
    const items = value.map((item) => item.trim()).filter(Boolean);
    if (items.length === 1) body[key] = items[0];
    else if (items.length > 1) body[key] = items;
    return;
  }
  const trimmed = value?.trim();
  if (trimmed) body[key] = trimmed;
}

function buildPodcastListBody(options: {
  page: number;
  pageSize: number;
  status?: PodcastModerationStatusCode;
  /** Combined list filter, for example `active,draft`. */
  statusWire?: string;
  statuses?: PodcastModerationStatusCode[];
  filters?: PodcastModerationListFilters;
  category_name?: string;
  category_names?: string[];
  from_date?: string;
  to_date?: string;
}): Record<string, unknown> {
  const body: Record<string, unknown> = {
    page: options.page,
    offset: options.pageSize,
  };
  if (options.statusWire) {
    body.status = options.statusWire;
  } else if (options.status !== undefined) {
    body.status = toPodcastApiStatusWire(options.status);
  }
  if (options.statuses && options.statuses.length > 0) {
    body.statuses = options.statuses.map((code) =>
      toPodcastApiStatusWire(code),
    );
  }
  assignPodcastFilter(
    body,
    'category_name',
    options.filters?.category_name ?? options.category_name,
  );
  if (options.category_names && options.category_names.length > 0) {
    body.category_names = options.category_names;
  }
  assignPodcastFilter(
    body,
    'from_date',
    options.filters?.from_date ?? options.from_date,
  );
  assignPodcastFilter(body, 'to_date', options.filters?.to_date ?? options.to_date);
  assignPodcastFilter(body, 'author_name', options.filters?.author_name);
  assignPodcastFilter(
    body,
    'author_user_mbp_id',
    options.filters?.author_user_mbp_id,
  );
  assignPodcastFilter(body, 'author_state', options.filters?.author_state);
  assignPodcastFilter(body, 'author_district', options.filters?.author_district);
  assignPodcastFilter(body, 'title', options.filters?.title);
  return body;
}

async function postPodcastList(
  body: Record<string, unknown>,
  token: string,
): Promise<unknown> {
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
  return payload;
}

async function listByStatus(
  status: PodcastModerationStatusCode,
  options?: {
    token?: string;
    pageSize?: number;
    maxPages?: number;
    filters?: PodcastModerationListFilters;
  },
): Promise<PodcastApiItem[]> {
  const token = readPodcastToken(options?.token);
  if (!token) {
    throw new Error(
      'Podcast moderation token is missing. Please sign in again so cookie `token` is available.',
    );
  }

  const pageSize = options?.pageSize ?? PODCAST_MODERATION_PAGE_SIZE;
  const maxPages = options?.maxPages ?? 20;
  const all: PodcastApiItem[] = [];
  const seen = new Set<string>();

  for (let page = 1; page <= maxPages; page += 1) {
    const payload = await postPodcastList(
      buildPodcastListBody({
        page,
        pageSize,
        status,
        filters: options?.filters,
      }),
      token,
    );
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
  filters?: PodcastModerationListFilters;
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

  const body = buildPodcastListBody({
    page,
    pageSize: limit,
    status: options?.status,
    statuses: options?.statuses,
    category_name: options?.category_name,
    category_names: options?.category_names,
    from_date: options?.from_date,
    to_date: options?.to_date,
    filters: options?.filters,
  });

  try {
    const payload = await postPodcastList(body, token);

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

/**
 * Approved queue mirrors articles: published (active) + unpublished (draft).
 * Pending queue is inactive only.
 */
function statusesForQueue(
  queue: PodcastModerationQueue,
): PodcastModerationStatusCode[] {
  return queue === 'approved'
    ? [
        PODCAST_MODERATION_STATUS.published,
        PODCAST_MODERATION_STATUS.unpublished,
      ]
    : [PODCAST_MODERATION_STATUS.pending];
}

/** Approved listing is one call: published and unpublished together. */
function listStatusWire(queue: PodcastModerationQueue): string {
  return queue === 'approved' ? 'active,draft' : 'inactive';
}

/**
 * One podcast-list request for the current table page.
 * Pending sends `inactive`. Approved sends `active,draft`.
 */
export async function fetchPodcastModerationPage(
  queue: PodcastModerationQueue,
  options?: {
    token?: string;
    page?: number;
    pageSize?: number;
    filters?: PodcastModerationListFilters;
  },
): Promise<{ rows: ModerationSubmissionRow[]; total: number }> {
  const token = readPodcastToken(options?.token);
  if (!token) {
    throw new Error(
      'Podcast moderation token is missing. Please sign in again so cookie `token` is available.',
    );
  }

  const page = Math.max(1, Math.floor(options?.page ?? 1));
  const pageSize = options?.pageSize ?? PODCAST_MODERATION_PAGE_SIZE;

  try {
    const payload = await postPodcastList(
      buildPodcastListBody({
        page,
        pageSize,
        statusWire: listStatusWire(queue),
        filters: options?.filters,
      }),
      token,
    );
    const parsed = unwrapPodcastListResponse(payload, { page, limit: pageSize });

    return {
      rows: dedupePodcastModerationRows(
        mapPodcastsToModerationRows(parsed.items, queue),
      ),
      total: parsed.total,
    };
  } catch (error) {
    if (queue === 'approved' && isPodcastAuthFailure(error)) {
      const rows = await fetchApprovedPodcastsFromPublicListing();
      return { rows, total: rows.length };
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

export async function fetchPodcastModerationRows(
  queue: PodcastModerationQueue,
  options?: {
    token?: string;
    pageSize?: number;
    filters?: PodcastModerationListFilters;
  },
): Promise<ModerationSubmissionRow[]> {
  const token = readPodcastToken(options?.token);
  if (!token) {
    throw new Error(
      'Podcast moderation token is missing. Please sign in again so cookie `token` is available.',
    );
  }

  try {
    const statuses = statusesForQueue(queue);
    const settled = await Promise.allSettled(
      statuses.map((status) => listByStatus(status, options)),
    );

    const failures = settled.filter((result) => result.status === 'rejected');
    if (failures.length === settled.length && failures.length > 0) {
      const first = failures[0];
      if (first.status === 'rejected') throw first.reason;
    }

    const items: PodcastApiItem[] = [];
    for (let i = 0; i < settled.length; i += 1) {
      const result = settled[i];
      const status = statuses[i]!;
      if (result.status !== 'fulfilled') continue;
      for (const item of result.value) {
        // Preserve API status when present; otherwise stamp the bucket we fetched.
        items.push({
          ...item,
          status: item.status ?? String(status),
        });
      }
    }

    return dedupePodcastModerationRows(
      mapPodcastsToModerationRows(items, queue),
    );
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
