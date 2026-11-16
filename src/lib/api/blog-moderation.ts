/**
 * WordPress Voices blog moderation APIs (mybharat_blog_frontend dashboard):
 * POST /fetch-blog-list — pending (3) / approved (0,1) / rejected (2)
 * POST /fetch-my-blogs — signed-in author's blogs including drafts
 * POST /update-blog — approve (1) / reject (2)
 * POST /update-my-blog — full content edit
 *
 * Status codes (same as mybharat_blog_frontend BlogModerationStatus):
 * 0 = unpublished · 1 = published (approved) · 2 = rejected · 3 = pending
 */

// --- Config (env, URLs, constants) ---

import {
  BLOG_WP_API_ENV_HINT,
  resolveBlogWpApiBase,
} from '@/lib/env';

export { resolveBlogWpApiBase } from '@/lib/env';

/**
 * Dev-only WP token fallback when cookie `token` is unavailable (localhost).
 * Production builds always use cookie-only auth — value is '' at `next build` time.
 */
export const BLOG_WP_API_TOKEN =
  process.env.NODE_ENV === 'production'
    ? ''
    : process.env.NEXT_PUBLIC_WP_API_TOKEN?.trim() || '';

export const BLOG_MODERATION_REVALIDATE_SECONDS = 60;

/** Default page size for fetch-blog-list (`offset` field = page size in WP API). */
export const BLOG_MODERATION_PAGE_SIZE = 100;

/** Safety cap when paging through large moderation lists. */
export const BLOG_MODERATION_MAX_PAGES = 50;

export const BLOG_MODERATION_REST = {
  fetchBlogList: '/fetch-blog-list',
  fetchMyBlogs: '/fetch-my-blogs',
  fetchBlogKpi: '/fetch-blog-kpi',
  updateBlog: '/update-blog',
  updateMyBlog: '/update-my-blog',
  fetchBlogDetails: '/fetch-blog-details',
  postBlog: '/post-blog',
  fetchBlogEngagement: '/fetch-blog-engagement',
  recordBlogView: '/record-blog-view',
  addBlogLike: '/add-blog-like',
  removeBlogLike: '/remove-blog-like',
} as const;

/**
 * Blog moderation statuses (WordPress Voices / mybharat v1):
 * 1 = published, 0 = unpublished, 2 = rejected, 3 = pending, 4 = draft (post-blog copy)
 */
export const BLOG_MODERATION_STATUS = {
  unpublished: 0,
  published: 1,
  rejected: 2,
  pending: 3,
  draft: 4,
} as const;

export type BlogModerationStatusCode =
  (typeof BLOG_MODERATION_STATUS)[keyof typeof BLOG_MODERATION_STATUS];

/**
 * Save as Draft keeps WP draft status 4 so My Stories can show Draft.
 */
export function toPersistedDraftBlogStatus(
  status: number,
):
  | typeof BLOG_MODERATION_STATUS.unpublished
  | typeof BLOG_MODERATION_STATUS.pending
  | typeof BLOG_MODERATION_STATUS.draft {
  if (status === BLOG_MODERATION_STATUS.pending) {
    return BLOG_MODERATION_STATUS.pending;
  }
  if (status === BLOG_MODERATION_STATUS.draft) {
    return BLOG_MODERATION_STATUS.draft;
  }
  return BLOG_MODERATION_STATUS.unpublished;
}

export function isBlogWpApiConfigured(): boolean {
  return Boolean(resolveBlogWpApiBase());
}

export function buildBlogWpUrl(path: string): string {
  const base = resolveBlogWpApiBase();
  if (!base) {
    throw new Error(`${BLOG_WP_API_ENV_HINT} is not configured`);
  }
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${base}${normalized}`;
}

// --- Server API ---
import {
  EMPTY_MODERATION_KPI,
  normalizeModerationKpiEnvelope,
} from '@/lib/moderation/kpi-normalize';
import { readAuthToken } from '@/lib/auth-token';
import { fetchWithTimeout } from '@/lib/fetch-with-timeout';
import { resolveBlogIdParam } from '@/lib/id-crypto';
import { mapBlogsToModerationRows, mapBlogToModerationRow } from '@/lib/mappers/blog-to-moderation';
import { mapBlogItemToDetailContent } from '@/lib/mappers/blog-to-detail';
import { loadLocationContext } from '@/lib/mappers/location-context';
import type {
  BlogApiItem,
  CreateBlogPayload,
  UpdateBlogContentPayload,
} from '@/types/blog';
import type { DetailPageContent } from '@/types/detail';
import type { ModerationKpiCounts, ModerationSubmissionRow } from '@/types/moderation';

export type FetchBlogListPayload = {
  blog_title?: string;
  posted_date?: string;
  from_date?: string;
  to_date?: string;
  blog_status?: number[];
  category_id?: string;
  category_name?: string;
  category_names?: string[];
  author_state?: string | string[];
  author_district?: string | string[];
  author_name?: string;
  blog_post_code?: string;
  author_country?: string;
  author_user_mbp_id?: string;
  author_user_id?: string;
  page: number;
  /** WP API uses `offset` as page size (not skip). */
  offset: number;
};

/** Moderation queue tabs — same as mybharat_blog_frontend `BlogDashboardTab` subset. */
export type WrittenModerationQueue = 'pending' | 'approved' | 'rejected';

/**
 * Filter fields for `POST /fetch-blog-list` — mirrors reference
 * `BlogDashboardFilters` (moderation tabs).
 */
export type WrittenModerationFilters = {
  mbpId?: string;
  userName?: string;
  country?: string;
  postCode?: string;
  title?: string;
  category?: string;
  /** @deprecated Legacy single-date field; range now sent via dateFrom/dateTo. */
  datePosted?: string;
  /** Range filter — From date (YYYY-MM-DD). */
  dateFrom?: string;
  /** Range filter — To date (YYYY-MM-DD). */
  dateTo?: string;
  /** Author state name(s). */
  states?: string[];
  /** Author district name(s). */
  districts?: string[];
  /** Approved queue only: '' | '0' (unpublished) | '1' (published) */
  status?: string;
};

export type UpdateBlogStatusPayload = {
  blog_id: number;
  blog_status: BlogModerationStatusCode;
  rejection_reason?: string;
  status_changed_by?: string;
};

type WpEnvelope = {
  status_code?: number | string;
  success?: boolean;
  message?: string | Record<string, unknown>;
  data?:
    | {
        blogs?: BlogApiItem[];
        pagination?: { total?: number };
        total?: number;
      }
    | BlogApiItem[]
    | BlogApiItem;
};

function resolveBlogToken(explicit?: string): string {
  return readAuthToken(explicit, BLOG_WP_API_TOKEN);
}

function extractMessage(
  message: WpEnvelope['message'],
  fallback: string,
): string {
  if (typeof message === 'string' && message.trim()) return message.trim();
  if (message && typeof message === 'object') {
    const parts = Object.values(message).flatMap((value) => {
      if (typeof value === 'string' && value.trim()) return [value.trim()];
      if (Array.isArray(value)) {
        return value.filter(
          (item): item is string =>
            typeof item === 'string' && item.trim().length > 0,
        );
      }
      return [];
    });
    if (parts.length) return parts.join(' · ');
  }
  return fallback;
}

function isBlogEnvelopeError(envelope: WpEnvelope): boolean {
  if (envelope.success === false) return true;
  const code = Number(envelope.status_code);
  return Number.isFinite(code) && code >= 400;
}

function isBlogPostAccepted(envelope: WpEnvelope): boolean {
  if (isBlogEnvelopeError(envelope)) return false;
  if (envelope.success === true) return true;

  const statusCode = String(envelope.status_code ?? '200');
  // 202 = queued/async create; WP often returns this with HTTP 200.
  if (statusCode === '200' || statusCode === '201' || statusCode === '202') {
    return true;
  }

  // update-blog sometimes echoes the new blog_status (0–4) as status_code.
  const numericStatus = Number(envelope.status_code);
  if (
    Number.isInteger(numericStatus) &&
    numericStatus >= 0 &&
    numericStatus <= 4
  ) {
    return true;
  }

  const message = extractMessage(envelope.message, '').toLowerCase();
  if (
    message.includes('queued successfully') ||
    message.includes('queued for approval') ||
    message.includes('queued as draft') ||
    message.includes('created successfully') ||
    message.includes('submitted successfully') ||
    message.includes('saved successfully') ||
    message.includes('updated') ||
    message.includes('approved') ||
    message.includes('rejected')
  ) {
    return true;
  }

  const data = envelope.data;
  return Boolean(
    data &&
      typeof data === 'object' &&
      'blog_id' in data &&
      data.blog_id != null &&
      String(data.blog_id).trim() !== '',
  );
}

function compactPayload(
  payload: Record<string, unknown>,
): Record<string, unknown> {
  // Match mybharat_blog_frontend: send only non-empty filters.
  return Object.fromEntries(
    Object.entries(payload).filter(([key, value]) => {
      if (key === 'page' || key === 'offset') return true;
      if (Array.isArray(value)) return value.length > 0;
      if (typeof value === 'number') return true;
      if (typeof value === 'string') return value.trim() !== '';
      return String(value ?? '').trim() !== '';
    }),
  );
}

async function postWpJson<T>(
  path: string,
  body: Record<string, unknown>,
  options?: { token?: string; revalidate?: number; compact?: boolean },
): Promise<T> {
  const token = resolveBlogToken(options?.token);
  if (!token) {
    throw new Error(
      'Token is missing. Login so cookie `token` is set, or set NEXT_PUBLIC_WP_API_TOKEN in local `.env` only.',
    );
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    token,
  };

  const init: RequestInit & { next?: { revalidate: number } } = {
    method: 'POST',
    headers,
    body: JSON.stringify(
      options?.compact === false ? body : compactPayload(body),
    ),
  };

  if (typeof window === 'undefined' && options?.revalidate != null) {
    init.next = { revalidate: options.revalidate };
  }

  const response = await fetchWithTimeout(buildBlogWpUrl(path), init);
  const json = (await response.json().catch(() => null)) as T | null;

  if (!response.ok) {
    const message =
      json && typeof json === 'object' && 'message' in json
        ? extractMessage(
            (json as WpEnvelope).message,
            `Request failed (${response.status})`,
          )
        : `Request failed (${response.status})`;
    throw new Error(message);
  }

  if (!json) {
    throw new Error('Empty response from blog API');
  }

  return json;
}

async function fetchBlogListByPath(
  path: string,
  payload: FetchBlogListPayload,
  options?: { token?: string },
): Promise<{ blogs: BlogApiItem[]; total: number }> {
  if (!isBlogWpApiConfigured()) {
    return { blogs: [], total: 0 };
  }

  const envelope = await postWpJson<WpEnvelope>(
    path,
    payload,
    {
      token: options?.token,
      revalidate: BLOG_MODERATION_REVALIDATE_SECONDS,
    },
  );

  const statusCode = String(envelope.status_code ?? '200');
  const data = envelope.data;
  const blogs = Array.isArray(data)
    ? data.filter((item): item is BlogApiItem => Boolean(asBlogApiItem(item)))
    : data && typeof data === 'object' && 'blogs' in data
      ? (data.blogs ?? [])
      : [];
  if (statusCode !== '200' && blogs.length === 0) {
    throw new Error(
      extractMessage(envelope.message, 'Failed to fetch blog list'),
    );
  }

  const total =
    Number(
      data && typeof data === 'object' && !Array.isArray(data) && 'pagination' in data
        ? data.pagination?.total
        : data && typeof data === 'object' && !Array.isArray(data) && 'total' in data
          ? (data as { total?: number }).total
          : blogs.length,
    ) || blogs.length;
  return { blogs, total };
}

export async function fetchBlogModerationList(
  payload: FetchBlogListPayload,
  options?: { token?: string },
): Promise<{ blogs: BlogApiItem[]; total: number }> {
  return fetchBlogListByPath(
    BLOG_MODERATION_REST.fetchBlogList,
    payload,
    options,
  );
}

/**
 * POST /fetch-my-blogs — current user's blogs (token-scoped), including drafts.
 * Distinct from moderator POST /fetch-blog-list.
 */
export async function fetchMyBlogs(
  payload: FetchBlogListPayload,
  options?: { token?: string },
): Promise<{ blogs: BlogApiItem[]; total: number }> {
  return fetchBlogListByPath(
    BLOG_MODERATION_REST.fetchMyBlogs,
    payload,
    options,
  );
}

function titlesMatch(left: string, right: string): boolean {
  return left.trim().toLowerCase() === right.trim().toLowerCase();
}

/**
 * post-blog is queued; poll fetch-my-blogs until the new title appears (or timeout).
 */
export async function waitForMyBlogByTitle(
  title: string,
  options?: { timeoutMs?: number; intervalMs?: number; token?: string },
): Promise<BlogApiItem | null> {
  const needle = title.trim();
  if (!needle) return null;

  const timeoutMs = options?.timeoutMs ?? 12000;
  const intervalMs = options?.intervalMs ?? 1500;
  const started = Date.now();

  while (Date.now() - started <= timeoutMs) {
    const result = await fetchMyBlogs(
      {
        page: 1,
        offset: 20,
        blog_status: [
          BLOG_MODERATION_STATUS.pending,
          BLOG_MODERATION_STATUS.unpublished,
          BLOG_MODERATION_STATUS.draft,
          BLOG_MODERATION_STATUS.published,
          BLOG_MODERATION_STATUS.rejected,
        ],
      },
      { token: options?.token },
    );
    const match = result.blogs.find((item) =>
      titlesMatch(item.blog_title, needle),
    );
    if (match) return match;
    if (Date.now() - started + intervalMs > timeoutMs) break;
    await new Promise((resolve) => {
      setTimeout(resolve, intervalMs);
    });
  }

  return null;
}

/** Moderation dashboard KPI — POST /fetch-blog-kpi. */
export async function fetchBlogModerationKpi(options?: {
  token?: string;
}): Promise<ModerationKpiCounts> {
  if (!isBlogWpApiConfigured()) {
    return { ...EMPTY_MODERATION_KPI, this_week: { ...EMPTY_MODERATION_KPI.this_week } };
  }

  const envelope = await postWpJson<Record<string, unknown>>(
    BLOG_MODERATION_REST.fetchBlogKpi,
    {},
    {
      token: options?.token,
      revalidate: BLOG_MODERATION_REVALIDATE_SECONDS,
    },
  );

  return normalizeModerationKpiEnvelope(envelope);
}

/** 1=published, 0=unpublished, 2=rejected, 3=pending — reference `statusForTab`. */
function statusForQueue(queue: WrittenModerationQueue): number[] {
  if (queue === 'pending') return [BLOG_MODERATION_STATUS.pending];
  if (queue === 'approved') {
    return [
      BLOG_MODERATION_STATUS.unpublished,
      BLOG_MODERATION_STATUS.published,
    ];
  }
  return [BLOG_MODERATION_STATUS.rejected];
}

function blogStatusForApi(
  status: number | number[] | '',
): number[] | undefined {
  if (status === '') return undefined;
  return Array.isArray(status) ? status : [status];
}

/** Name list → single value / array / undefined for the list payload. */
function toBlogNameFilter(values?: string[]): string | string[] | undefined {
  const items = (values ?? []).map((value) => value.trim()).filter(Boolean);
  if (items.length === 0) return undefined;
  return items.length === 1 ? items[0] : items;
}

function queueToModerationQueue(
  queue: WrittenModerationQueue,
): 'pending' | 'approved' {
  return queue === 'approved' ? 'approved' : 'pending';
}

/**
 * Dashboard-shaped payload — same field mapping as mybharat_blog_frontend
 * `fetchBlogDashboardRows` → `POST /fetch-blog-list`.
 */
function buildListPayloadFromFilters(
  queue: WrittenModerationQueue,
  filters: WrittenModerationFilters | undefined,
  page: number,
  pageSize: number,
): FetchBlogListPayload {
  const statusFromFilter =
    filters?.status !== undefined && String(filters.status).trim() !== ''
      ? Number(filters.status)
      : '';
  const blog_status = blogStatusForApi(
    statusFromFilter !== '' && !Number.isNaN(statusFromFilter)
      ? statusFromFilter
      : statusForQueue(queue),
  );

  const fromDate = (filters?.dateFrom ?? '').trim();
  const toDate = (filters?.dateTo ?? '').trim();
  const authorState = toBlogNameFilter(filters?.states);
  const authorDistrict = toBlogNameFilter(filters?.districts);

  return {
    blog_title: filters?.title ?? '',
    // Date filtering is driven by from_date/to_date. posted_date kept (empty)
    // for backward-compatible request shape only.
    posted_date: '',
    ...(fromDate ? { from_date: fromDate } : {}),
    ...(toDate ? { to_date: toDate } : {}),
    ...(authorState ? { author_state: authorState } : {}),
    ...(authorDistrict ? { author_district: authorDistrict } : {}),
    ...(blog_status ? { blog_status } : {}),
    category_id: '',
    category_name: filters?.category ?? '',
    author_name: filters?.userName ?? '',
    blog_post_code: filters?.postCode ?? '',
    author_country: filters?.country ?? '',
    author_user_mbp_id: filters?.mbpId ?? '',
    author_user_id: '',
    page,
    offset: pageSize,
  };
}
/**
 * Paginated written-story rows for a moderation queue — same contract as
 * mybharat_blog_frontend `fetchBlogDashboardRows` (beta).
 */
export async function fetchWrittenModerationRows(params: {
  queue: WrittenModerationQueue;
  filters?: WrittenModerationFilters;
  page?: number;
  pageSize?: number;
  token?: string;
}): Promise<{ rows: ModerationSubmissionRow[]; total: number }> {
  const page = params.page ?? 1;
  const pageSize = params.pageSize ?? BLOG_MODERATION_PAGE_SIZE;

  const { blogs, total } = await fetchBlogModerationList(
    buildListPayloadFromFilters(params.queue, params.filters, page, pageSize),
    { token: params.token },
  );

  const totalItems =
    typeof total === 'number' && total > 0 ? total : blogs.length;

  // Always resolve from author_state_id / author_city_id via CDN master JSON.
  // Free-text author_city / author_address is often placeholder junk.
  const locationContext = await loadLocationContext(
    blogs.map((item) => ({
      stateId: item.author_state_id,
      districtId: item.author_city_id,
    })),
    { preferMasterIds: true },
  );

  return {
    rows: mapBlogsToModerationRows(
      blogs,
      queueToModerationQueue(params.queue),
      {
        states: locationContext.states,
        districts: locationContext.districts,
      },
    ),
    total: totalItems,
  };
}

/** Pending queue = blog_status 3. */
export async function fetchPendingWrittenStories(options?: {
  token?: string;
  pageSize?: number;
  filters?: WrittenModerationFilters;
  page?: number;
}): Promise<{ rows: ModerationSubmissionRow[]; total: number }> {
  return fetchWrittenModerationRows({
    queue: 'pending',
    filters: options?.filters,
    page: options?.page ?? 1,
    pageSize: options?.pageSize,
    token: options?.token,
  });
}

/** Approved queue = blog_status 0 + 1. */
export async function fetchApprovedWrittenStories(options?: {
  token?: string;
  pageSize?: number;
  filters?: WrittenModerationFilters;
  page?: number;
}): Promise<{ rows: ModerationSubmissionRow[]; total: number }> {
  return fetchWrittenModerationRows({
    queue: 'approved',
    filters: options?.filters,
    page: options?.page ?? 1,
    pageSize: options?.pageSize,
    token: options?.token,
  });
}

/** Rejected queue = blog_status 2. */
export async function fetchRejectedWrittenStories(options?: {
  token?: string;
  pageSize?: number;
  filters?: WrittenModerationFilters;
  page?: number;
}): Promise<{ rows: ModerationSubmissionRow[]; total: number }> {
  return fetchWrittenModerationRows({
    queue: 'rejected',
    filters: options?.filters,
    page: options?.page ?? 1,
    pageSize: options?.pageSize,
    token: options?.token,
  });
}

function asBlogApiItem(raw: unknown): BlogApiItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Partial<BlogApiItem>;
  if (item.blog_id == null || !String(item.blog_title ?? '').trim()) {
    return null;
  }
  return item as BlogApiItem;
}

function toDetailResult(blog: BlogApiItem): {
  blog: BlogApiItem;
  content: DetailPageContent;
  meta: ModerationSubmissionRow;
} | null {
  const content = mapBlogItemToDetailContent(blog, [blog]);
  const meta = mapBlogToModerationRow(blog);
  if (!meta) return null;
  return { blog, content, meta };
}

/**
 * Moderators can list blogs they cannot open via `/fetch-blog-details`
 * ("You are not allowed to view this blog"). Fall back to list rows which
 * already include title/description/cover for the review preview.
 */
async function findBlogInModerationLists(
  blogId: string | number,
  options?: { token?: string; preferredQueue?: WrittenModerationQueue },
): Promise<BlogApiItem | null> {
  const targetId = String(blogId);
  const pageSize = BLOG_MODERATION_PAGE_SIZE;
  const maxPages = Math.max(1, BLOG_MODERATION_MAX_PAGES);

  const preferred = options?.preferredQueue;
  const queues: WrittenModerationQueue[] = preferred
    ? [
        preferred,
        ...(['pending', 'approved', 'rejected'] as WrittenModerationQueue[]).filter(
          (queue) => queue !== preferred,
        ),
      ]
    : ['pending', 'approved', 'rejected'];

  for (const queue of queues) {
    for (let page = 1; page <= maxPages; page += 1) {
      const { blogs, total } = await fetchBlogModerationList(
        buildListPayloadFromFilters(queue, undefined, page, pageSize),
        { token: options?.token },
      );

      const match = blogs.find((item) => String(item.blog_id) === targetId);
      if (match) return match;

      const loaded = page * pageSize;
      if (blogs.length === 0 || loaded >= total) break;
    }
  }

  return null;
}

/**
 * Fetch a single blog via POST /fetch-blog-details (`{ blog_id }`).
 * Returns null when WP is unconfigured, id is invalid, or status is not 200.
 */
export async function fetchBlogDetailsById(
  blogId: string | number,
  options?: { token?: string },
): Promise<BlogApiItem | null> {
  if (!isBlogWpApiConfigured()) return null;

  const resolvedBlogId = resolveBlogIdParam(String(blogId));
  if (resolvedBlogId <= 0) return null;

  try {
    const envelope = await postWpJson<WpEnvelope>(
      BLOG_MODERATION_REST.fetchBlogDetails,
      { blog_id: resolvedBlogId },
      { token: options?.token },
    );

    if (String(envelope.status_code ?? '') !== '200') return null;

    // Wrapped `{ data: blog }` and flat bodies (blog fields beside
    // status_code, including state/district) are both valid.
    return asBlogApiItem(envelope.data) ?? asBlogApiItem(envelope);
  } catch {
    return null;
  }
}

/**
 * Single written-story detail for Review Submission.
 * Prefers POST /fetch-blog-details; falls back to fetch-blog-list when the
 * details endpoint denies access for the current moderator token.
 */
export async function fetchWrittenStoryDetails(
  blogId: string | number,
  options?: { token?: string; preferredQueue?: WrittenModerationQueue },
): Promise<{
  blog: BlogApiItem;
  content: DetailPageContent;
  meta: ModerationSubmissionRow;
} | null> {
  if (!isBlogWpApiConfigured()) return null;

  const resolvedBlogId = resolveBlogIdParam(String(blogId));
  if (resolvedBlogId <= 0) return null;

  let detailsError: Error | null = null;

  try {
    const blog = await fetchBlogDetailsById(resolvedBlogId, options);
    if (blog) return toDetailResult(blog);

    const envelope = await postWpJson<WpEnvelope>(
      BLOG_MODERATION_REST.fetchBlogDetails,
      { blog_id: resolvedBlogId },
      { token: options?.token },
    );

    detailsError = new Error(
      extractMessage(envelope.message, 'Failed to fetch blog details'),
    );
  } catch (error) {
    detailsError =
      error instanceof Error
        ? error
        : new Error('Failed to fetch blog details');
  }

  const listed = await findBlogInModerationLists(resolvedBlogId, options);
  if (listed) return toDetailResult(listed);

  if (detailsError) throw detailsError;
  return null;
}

export async function updateBlogModerationStatus(
  payload: UpdateBlogStatusPayload,
  options?: { token?: string },
): Promise<void> {
  if (!isBlogWpApiConfigured()) {
    throw new Error('Blog WordPress API is not configured');
  }

  const envelope = await postWpJson<WpEnvelope>(
    BLOG_MODERATION_REST.updateBlog,
    payload,
    { token: options?.token },
  );

  if (!isBlogPostAccepted(envelope)) {
    throw new Error(
      extractMessage(envelope.message, 'Failed to update blog status'),
    );
  }
}

/**
 * POST /update-my-blog — content edit (title, body, cover, category, location, bio, status).
 * Auth: token header. Distinct from status-only POST /update-blog.
 * Do not send author_name or posted_date.
 */
export async function updateBlogContent(
  payload: UpdateBlogContentPayload,
  options?: { token?: string },
): Promise<BlogApiItem | UpdateBlogContentPayload | unknown> {
  if (!isBlogWpApiConfigured()) {
    throw new Error('Blog WordPress API is not configured');
  }

  const envelope = await postWpJson<WpEnvelope>(
    BLOG_MODERATION_REST.updateMyBlog,
    payload as unknown as Record<string, unknown>,
    { token: options?.token, compact: false },
  );

  if (!isBlogPostAccepted(envelope)) {
    throw new Error(
      extractMessage(envelope.message, 'Failed to update blog'),
    );
  }

  const blog = asBlogApiItem(envelope.data);
  return blog ?? envelope.data ?? payload;
}

async function createBlogAtPath(
  path: string,
  payload: CreateBlogPayload,
  options?: { token?: string },
): Promise<BlogApiItem | CreateBlogPayload | unknown> {
  if (!isBlogWpApiConfigured()) {
    throw new Error('Blog WordPress API is not configured');
  }

  const envelope = await postWpJson<WpEnvelope>(
    path,
    payload as unknown as Record<string, unknown>,
    { token: options?.token },
  );

  if (!isBlogPostAccepted(envelope)) {
    throw new Error(
      extractMessage(envelope.message, 'Failed to create blog'),
    );
  }

  const blog = asBlogApiItem(envelope.data);
  return blog ?? envelope.data ?? payload;
}

/**
 * POST /post-blog — create a blog. Author "Save as Draft" persists as pending (3)
 * because WP does not list status 4/0 from this queue on fetch-my-blogs.
 * Auth: Bearer / token header. Author fields are bound from the token server-side.
 */
export async function postBlog(
  payload: CreateBlogPayload,
  options?: { token?: string },
): Promise<BlogApiItem | CreateBlogPayload | unknown> {
  return createBlogAtPath(BLOG_MODERATION_REST.postBlog, payload, options);
}

export async function approveWrittenStory(params: {
  blogId: number | string;
  statusChangedBy?: string;
  token?: string;
}): Promise<void> {
  await updateBlogModerationStatus(
    {
      blog_id: Number(params.blogId),
      blog_status: BLOG_MODERATION_STATUS.published,
      ...(params.statusChangedBy
        ? { status_changed_by: params.statusChangedBy }
        : {}),
    },
    { token: params.token },
  );
}

export async function unpublishWrittenStory(params: {
  blogId: number | string;
  statusChangedBy?: string;
  token?: string;
}): Promise<void> {
  await updateBlogModerationStatus(
    {
      blog_id: Number(params.blogId),
      blog_status: BLOG_MODERATION_STATUS.unpublished,
      ...(params.statusChangedBy
        ? { status_changed_by: params.statusChangedBy }
        : {}),
    },
    { token: params.token },
  );
}

export async function rejectWrittenStory(params: {
  blogId: number | string;
  reason: string;
  statusChangedBy?: string;
  token?: string;
}): Promise<void> {
  await updateBlogModerationStatus(
    {
      blog_id: Number(params.blogId),
      blog_status: BLOG_MODERATION_STATUS.rejected,
      rejection_reason: params.reason.trim() || 'Rejected',
      ...(params.statusChangedBy
        ? { status_changed_by: params.statusChangedBy }
        : {}),
    },
    { token: params.token },
  );
}
