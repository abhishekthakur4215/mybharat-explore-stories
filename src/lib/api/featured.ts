/**
 * Client for the Success Stories featured-placement API
 * (`POST /stories/v1/*`). All routes require portal JWT
 * (cookie `token` → Bearer + `token` headers, with env fallback).
 */
import { FEATURED_API_BASE_URL as SHARED_FEATURED_API_BASE_URL } from '@/constants/constants';
import { authHeadersFromToken, readAuthToken, readDevOnlyEnvToken } from '@/lib/auth-token';
import { fetchWithTimeout } from '@/lib/fetch-with-timeout';
import { getArticle, isPubliclyPublishedArticle, listArticles } from '@/lib/api/articles';
import { loadLocationContext } from '@/lib/mappers/location-context';
import { firstNonEmpty } from '@/lib/strings';
import { ARTICLE_MODERATION_STATUS } from '@/lib/mappers/article-to-moderation';
import { getPublishedBlogs } from '@/lib/api/blogs';
import { buildModerationReviewHref } from '@/lib/api/moderation';
import { fetchPodcastListing } from '@/lib/api/podcasts';
import { mapArticleToModerationRow, resolveArticleFeaturedId } from '@/lib/mappers/article-to-moderation';
import { mapArticleItemToCard } from '@/lib/mappers/article-to-story';
import { mapBlogItemToCard, formatBlogDate } from '@/lib/mappers/blog-to-story';
import { mapBlogToModerationRow } from '@/lib/mappers/blog-to-moderation';
import {
  mapPodcastItemToEpisode,
  resolvePodcastId,
} from '@/lib/mappers/podcast-to-ui';
import { mapPodcastToModerationRow } from '@/lib/mappers/podcast-to-moderation';
import type { PublishingSettings } from '@/lib/moderation/publishing-settings';
import type { BlogStoryCard } from '@/types/blog';
import type { PodcastEpisode } from '@/data/podcasts';
import type {
  CreateFeaturedPayload,
  FeaturedApiError,
  FeaturedContent,
  FeaturedContentType,
  FeaturedEnvelope,
  FeaturedErrorCode,
  FeaturedErrorData,
  FeaturedListParams,
  FeaturedPaginatedApiData,
  FeaturedPaginatedData,
  FeaturedQueuedData,
  FeaturedQueuedResult,
  RemoveFeaturedPayload,
  ReorderFeaturedPayload,
  ToggleFeaturedPayload,
} from '@/types/featured';
import type {
  ModerationContentType,
  ModerationFeaturedItem,
  ModerationSubmissionRow,
} from '@/types/moderation';
import type { ArticleApiItem } from '@/types/articles';
import type { BlogApiItem } from '@/types/blog';
import type { PodcastApiItem } from '@/types/podcast';

// --- Config ---

/**
 * Config for the Success Stories featured-placement microservice.
 * Placement only — titles/media come from blog/podcast services.
 */

export const FEATURED_API_BASE = SHARED_FEATURED_API_BASE_URL;

/** Single reorder/create bucket for Featured Youth Stories. */
export const FEATURED_DEFAULT_CATEGORY = 'youth';

/** Active featured cap per content_type (article | blog | podcast). */
export const FEATURED_ACTIVE_LIMIT_PER_TYPE = 3;

/**
 * Reels have their own bucket so they never take a story's homepage slot.
 * Slots 1–5 match the backend reel cap (FEATURED_MAX_REELS).
 */
export const FEATURED_REEL_CATEGORY = 'reels';
export const FEATURED_REEL_LIMIT = 5;

/** Placement category for a content type (`reels` for reels, else `youth`). */
export function featuredCategoryFor(contentType: FeaturedContentType): string {
  return contentType === 'reel'
    ? FEATURED_REEL_CATEGORY
    : FEATURED_DEFAULT_CATEGORY;
}

/** Number of homepage slots for a content type (5 for reels, else 3). */
export function featuredSlotLimitFor(contentType: FeaturedContentType): number {
  return contentType === 'reel'
    ? FEATURED_REEL_LIMIT
    : FEATURED_ACTIVE_LIMIT_PER_TYPE;
}

export const FEATURED_REVALIDATE_SECONDS = Number(
  process.env.FEATURED_REVALIDATE_SECONDS ?? 60,
);

export function isFeaturedApiConfigured(): boolean {
  return Boolean(FEATURED_API_BASE);
}

/** Join featured API base with a path (e.g. `/stories/v1/fetch-featured`). */
export function buildFeaturedUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${FEATURED_API_BASE}${normalized}`;
}

/** YYYY-MM-DD in local calendar. */
export function toFeaturedDateString(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** from_date = today; to_date = today + visibleDays. */
export function featuredDateRangeFromVisibleDays(visibleDays: number): {
  from_date: string;
  to_date: string;
} {
  const days = Math.max(1, Math.min(365, Math.floor(visibleDays) || 30));
  const from = new Date();
  const to = new Date(from);
  to.setDate(to.getDate() + days);
  return {
    from_date: toFeaturedDateString(from),
    to_date: toFeaturedDateString(to),
  };
}

// --- Server API ---

const ERROR_MESSAGES: Record<string, string> = {
  DUPLICATE_FEATURED_CONTENT:
    'This content is already featured in this category.',
  DUPLICATE_POSITION: 'That featured position is already taken in this category.',
  FEATURED_LIMIT_EXCEEDED:
    'You can feature at most 3 active items per content type (5 for reels).',
  FEATURED_CONTENT_EXPIRED:
    'Expired featured items cannot be re-enabled. Update the end date first.',
  FEATURED_CONTENT_NOT_FOUND: 'Featured placement was not found.',
  NOT_FOUND: 'Featured placement was not found.',
  VALIDATION_ERROR: 'Please check the featured fields and try again.',
  RATE_LIMIT_EXCEEDED: 'Too many requests. Please wait a moment and try again.',
  REEL_NOT_APPROVED: 'Only approved reels can be featured.',
  REEL_NOT_FOUND: 'Reel was not found.',
};

const FEATURED_LIST_PAGE_SIZE = 100;
const FEATURED_LIST_MAX_PAGES = 50;

/** Fastify route prefix (`/api` comes from the featured API base URL). */
const FEATURED_V1 = '/stories/v1';

export function getFeaturedErrorMessage(
  errorCode?: FeaturedErrorCode,
  fallback?: string,
): string {
  if (errorCode && ERROR_MESSAGES[errorCode]) {
    return ERROR_MESSAGES[errorCode];
  }
  return fallback?.trim() || 'Featured request failed.';
}

function toFeaturedApiError(
  message: string,
  status: number,
  errorCode?: FeaturedErrorCode,
  errors?: Record<string, unknown>,
): FeaturedApiError {
  return Object.assign(new Error(message), {
    status,
    error_code: errorCode,
    errors,
  });
}

function isFlatPaginatedData(
  data: FeaturedContent[] | FeaturedPaginatedApiData | FeaturedPaginatedData | null | undefined,
): data is FeaturedPaginatedApiData {
  return Boolean(
    data &&
      typeof data === 'object' &&
      !Array.isArray(data) &&
      Array.isArray((data as FeaturedPaginatedApiData).items) &&
      typeof (data as FeaturedPaginatedApiData).current_page === 'number',
  );
}

function isNestedPaginatedData(
  data: FeaturedContent[] | FeaturedPaginatedApiData | FeaturedPaginatedData | null | undefined,
): data is FeaturedPaginatedData {
  return Boolean(
    data &&
      typeof data === 'object' &&
      !Array.isArray(data) &&
      Array.isArray((data as FeaturedPaginatedData).items) &&
      (data as FeaturedPaginatedData).meta &&
      typeof (data as FeaturedPaginatedData).meta.current_page === 'number',
  );
}

/** Normalize API list/paginated payloads into the client pagination shape. */
function normalizePaginated(
  data: FeaturedContent[] | FeaturedPaginatedApiData | FeaturedPaginatedData | null | undefined,
  fallbackPerPage: number,
): FeaturedPaginatedData {
  if (isNestedPaginatedData(data)) return data;
  if (isFlatPaginatedData(data)) {
    return {
      items: data.items,
      meta: {
        current_page: data.current_page,
        per_page: data.per_page,
        total: data.total,
        last_page: data.last_page,
      },
    };
  }
  const items = Array.isArray(data) ? data : [];
  return {
    items,
    meta: {
      current_page: 1,
      per_page: fallbackPerPage,
      total: items.length,
      last_page: 1,
    },
  };
}

function readFeaturedToken(explicit?: string): string {
  return readAuthToken(explicit, readDevOnlyEnvToken('FEATURED_API_TOKEN'));
}

function isFeaturedErrorData(data: unknown): data is FeaturedErrorData {
  return Boolean(
    data &&
      typeof data === 'object' &&
      !Array.isArray(data) &&
      'error_code' in data,
  );
}

function resolveFeaturedStatusCode(
  json: FeaturedEnvelope<unknown>,
  httpStatus: number,
): number {
  const payloadStatus = Number(json.status_code);
  if (Number.isFinite(payloadStatus) && payloadStatus > 0) {
    return payloadStatus;
  }
  return httpStatus;
}

function isFeaturedSuccessResponse(
  json: FeaturedEnvelope<unknown>,
  httpStatus: number,
): boolean {
  if (json.success === true) return true;
  if (json.success === false) return false;

  const statusCode = resolveFeaturedStatusCode(json, httpStatus);
  return httpStatus >= 200 && httpStatus < 300 && statusCode >= 200 && statusCode < 300;
}

function extractFeaturedFailure(
  json: FeaturedEnvelope<unknown>,
): {
  errorCode?: FeaturedErrorCode;
  errors?: Record<string, unknown>;
  message?: string;
} {
  if (json.error_code) {
    return {
      errorCode: json.error_code,
      errors: json.errors,
      message: json.message,
    };
  }

  if (isFeaturedErrorData(json.data)) {
    return {
      errorCode: json.data.error_code,
      errors: json.data.errors,
      message: json.message,
    };
  }

  return { message: json.message };
}

function unwrapFeaturedData<T>(json: FeaturedEnvelope<T>): T {
  if (json.success === true && json.data !== undefined) {
    return json.data as T;
  }

  return json.data as T;
}

type FeaturedFetchInit = RequestInit & {
  cache?: RequestCache;
  next?: { revalidate?: number | false };
  /** When false, skip auth (unused — v1 always requires JWT). */
  requireAuth?: boolean;
  token?: string;
  /** Use ISR revalidate for list fetches (still authenticated). */
  revalidate?: boolean;
};

async function featuredApi<T>(
  path: string,
  init?: FeaturedFetchInit,
): Promise<T> {
  const requireAuth = init?.requireAuth ?? true;

  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
  };

  if (init?.headers) {
    const extra = new Headers(init.headers);
    extra.forEach((value, key) => {
      headers[key] = value;
    });
  }

  if (requireAuth) {
    const token = readFeaturedToken(init?.token);
    if (!token) {
      throw toFeaturedApiError(
        'Featured auth token is missing. Please sign in again so cookie `token` is available.',
        401,
      );
    }
    Object.assign(headers, authHeadersFromToken(token));
  }

  const {
    requireAuth: _r,
    token: _t,
    revalidate: useRevalidate = true,
    ...fetchInit
  } = init ?? {};

  const res = await fetchWithTimeout(buildFeaturedUrl(path), {
    ...fetchInit,
    method: 'POST',
    headers,
    ...(useRevalidate
      ? {
          next: init?.next ?? { revalidate: FEATURED_REVALIDATE_SECONDS },
        }
      : { cache: 'no-store' as const }),
  });

  let json: FeaturedEnvelope<T>;
  try {
    json = (await res.json()) as FeaturedEnvelope<T>;
  } catch {
    throw toFeaturedApiError('Invalid response from featured API.', res.status);
  }

  if (!isFeaturedSuccessResponse(json, res.status)) {
    const failure = extractFeaturedFailure(json);
    const status = resolveFeaturedStatusCode(json, res.status);
    throw toFeaturedApiError(
      getFeaturedErrorMessage(failure.errorCode, failure.message),
      status,
      failure.errorCode,
      failure.errors,
    );
  }

  return unwrapFeaturedData(json);
}

function fetchBody(params: FeaturedListParams = {}): string {
  const body: Record<string, unknown> = {};
  if (params.category !== undefined) body.category = params.category;
  if (params.content_type !== undefined) body.content_type = params.content_type;
  if (params.featured !== undefined) body.featured = params.featured;
  if (params.include_expired !== undefined) {
    body.include_expired = params.include_expired;
  }
  if (params.from_date !== undefined) body.from_date = params.from_date;
  if (params.to_date !== undefined) body.to_date = params.to_date;
  if (params.limit !== undefined) body.limit = params.limit;
  if (params.per_page !== undefined) body.per_page = params.per_page;
  if (params.page !== undefined) body.page = params.page;
  return JSON.stringify(body);
}

/** List placements (non-paginated array, or paginated when `per_page` is set). */
export async function listFeatured(
  params: FeaturedListParams = {},
  options?: { token?: string; revalidate?: boolean },
): Promise<FeaturedContent[]> {
  const data = await featuredApi<
    FeaturedContent[] | FeaturedPaginatedApiData | FeaturedPaginatedData
  >(`${FEATURED_V1}/fetch-featured`, {
    body: fetchBody(params),
    requireAuth: true,
    token: options?.token,
    revalidate: options?.revalidate,
  });
  if (isFlatPaginatedData(data) || isNestedPaginatedData(data)) {
    return data.items;
  }
  return Array.isArray(data) ? data : [];
}

export async function listFeaturedPaginated(
  params: FeaturedListParams & { per_page: number },
  options?: { token?: string; revalidate?: boolean },
): Promise<FeaturedPaginatedData> {
  const data = await featuredApi<
    FeaturedContent[] | FeaturedPaginatedApiData | FeaturedPaginatedData
  >(`${FEATURED_V1}/fetch-featured`, {
    body: fetchBody(params),
    requireAuth: true,
    token: options?.token,
    revalidate: options?.revalidate,
  });
  return normalizePaginated(data, params.per_page);
}

/**
 * Walk all pages so lookups are not capped at the first 100 rows.
 */
export async function listAllFeatured(
  params: Omit<FeaturedListParams, 'limit' | 'page' | 'per_page'> = {},
  perPage = FEATURED_LIST_PAGE_SIZE,
  maxPages = FEATURED_LIST_MAX_PAGES,
  options?: { token?: string; revalidate?: boolean },
): Promise<FeaturedContent[]> {
  const all: FeaturedContent[] = [];

  for (let page = 1; page <= maxPages; page += 1) {
    const data = await listFeaturedPaginated(
      {
        ...params,
        page,
        per_page: perPage,
      },
      options,
    );
    all.push(...data.items);

    if (
      data.items.length === 0 ||
      page >= (data.meta.last_page || 1) ||
      data.items.length < perPage
    ) {
      break;
    }
  }

  return all;
}

/**
 * POST /post-featured. The backend only queues the placement (a RabbitMQ consumer writes the
 * row later), so a successful call does NOT mean the row exists yet. Re-fetch to confirm.
 */
export async function createFeatured(
  payload: CreateFeaturedPayload,
  options?: { token?: string },
): Promise<FeaturedQueuedResult> {
  const data = await featuredApi<FeaturedQueuedData | null>(
    `${FEATURED_V1}/post-featured`,
    {
      body: JSON.stringify(payload),
      requireAuth: true,
      token: options?.token,
      revalidate: false,
    },
  );
  return {
    queued: true,
    rmq_name: data?.debugging_details?.rmq_name,
  };
}
/**
 * Unfeature a placement (soft-off). Frees its homepage slot (1–3) for reuse.
 */
export async function removeFeaturedPlacement(
  payload: RemoveFeaturedPayload,
  options?: { token?: string; featuredBy?: string },
): Promise<void> {
  await toggleFeatured(
    {
      id: payload.id,
      featured: false,
      featured_by: options?.featuredBy,
    },
    options,
  );
}

export async function reorderFeatured(
  payload: ReorderFeaturedPayload,
  options?: { token?: string },
): Promise<FeaturedContent[]> {
  const data = await featuredApi<FeaturedContent[] | null>(
    `${FEATURED_V1}/reorder-featured`,
    {
      body: JSON.stringify(payload),
      requireAuth: true,
      token: options?.token,
      revalidate: false,
    },
  );
  return Array.isArray(data) ? data : [];
}

export async function toggleFeatured(
  payload: ToggleFeaturedPayload,
  options?: { token?: string },
): Promise<FeaturedContent> {
  return featuredApi<FeaturedContent>(`${FEATURED_V1}/toggle-featured`, {
    body: JSON.stringify(payload),
    requireAuth: true,
    token: options?.token,
    revalidate: false,
  });
}

export function isFeaturedApiError(error: unknown): error is FeaturedApiError {
  return (
    error instanceof Error &&
    typeof (error as FeaturedApiError).status === 'number'
  );
}

// --- Hydrate ---

/**
 * Join featured placements with blog/podcast/article microservices for UI cards.
 */

/** Moderation UI `written` ↔ API `blog`; articles and podcasts pass through. */
export function moderationContentTypeToFeatured(
  contentType: ModerationContentType,
): FeaturedContentType | null {
  if (contentType === 'written') return 'blog';
  if (contentType === 'article') return 'article';
  if (contentType === 'podcast') return 'podcast';
  if (contentType === 'reel') return 'reel';
  return null;
}

export function featuredContentTypeToModeration(
  contentType: FeaturedContentType,
): ModerationContentType | null {
  if (contentType === 'blog') return 'written';
  if (contentType === 'article') return 'article';
  if (contentType === 'podcast') return 'podcast';
  if (contentType === 'reel') return 'reel';
  return null;
}

export function parseFeaturedContentId(sourceId: string): number | null {
  const n = Number(sourceId);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.trunc(n);
}

function podcastNumericIds(item: PodcastApiItem): number[] {
  const ids = [item.podcast_id, item.post_id, item.id]
    .map((value) => {
      if (value === undefined || value === null || value === '') return null;
      const n = Number(value);
      return Number.isFinite(n) && n > 0 ? Math.trunc(n) : null;
    })
    .filter((value): value is number => value !== null);
  return [...new Set(ids)];
}

export function findPodcastByContentId(
  items: PodcastApiItem[],
  contentId: number,
): PodcastApiItem | null {
  const byNumeric = items.find((item) =>
    podcastNumericIds(item).includes(contentId),
  );
  if (byNumeric) return byNumeric;

  const asString = String(contentId);
  return (
    items.find((item) => resolvePodcastId(item) === asString) ?? null
  );
}

export function findBlogByContentId(
  blogs: BlogApiItem[],
  contentId: number,
): BlogApiItem | null {
  return blogs.find((item) => item.blog_id === contentId) ?? null;
}

export function findArticleByContentId(
  articles: ArticleApiItem[],
  contentId: number,
): ArticleApiItem | null {
  return (
    articles.find((item) => {
      if (
        typeof item.article_id === 'number' &&
        item.article_id === contentId
      ) {
        return true;
      }
      if (typeof item.id === 'number' && item.id === contentId) return true;
      const parsed = Number(item.id);
      return Number.isFinite(parsed) && parsed === contentId;
    }) ?? null
  );
}

async function listPublishedArticlesForFeatured(
  token: string,
  neededIds?: Set<number>,
): Promise<ArticleApiItem[]> {
  const all: ArticleApiItem[] = [];
  const foundIds = new Set<number>();
  let page = 1;
  let totalPages = 1;

  const stillNeedListScan = () =>
    !neededIds ||
    neededIds.size === 0 ||
    foundIds.size < neededIds.size;

  while (page <= totalPages && page <= 50 && stillNeedListScan()) {
    const result = await listArticles(
      {
        article_status: ARTICLE_MODERATION_STATUS.published,
        offset: 100,
        page,
      },
      { token },
    );
    all.push(...result.data);
    for (const article of result.data) {
      const featuredId = resolveArticleFeaturedId(article);
      if (featuredId != null) foundIds.add(featuredId);
    }
    totalPages = Math.max(1, result.meta.totalPages);
    if (result.data.length === 0) break;
    page += 1;
  }
  return all;
}

async function getPublishedArticles(
  token?: string,
  neededIds?: Set<number>,
): Promise<ArticleApiItem[]> {
  if (token) {
    try {
      return await listPublishedArticlesForFeatured(token, neededIds);
    } catch (error) {
      console.warn(
        '[featured] Published articles list failed, falling back to search:',
        error,
      );
    }
  }

  try {
    const { fetchArticlesFromSearchApi } = await import(
      '@/lib/api/search-content'
    );
    const searchArticles = await fetchArticlesFromSearchApi({ limit: 50 });
    if (searchArticles.length > 0) {
      return searchArticles;
    }
  } catch {
    // Fall back to backend listArticles
  }

  if (!token) return [];

  try {
    return await listPublishedArticlesForFeatured(token, neededIds);
  } catch (error) {
    console.error('[featured] Failed to load articles for hydration:', error);
    return [];
  }
}

/** Fetch only the article rows needed for featured placements (parallel, capped). */
async function fetchArticlesByContentIds(
  contentIds: number[],
  token?: string,
): Promise<ArticleApiItem[]> {
  const unique = [...new Set(contentIds.filter((id) => Number.isFinite(id) && id > 0))];
  if (unique.length === 0) return [];

  const { fetchArticleByIdFromSearchApi } = await import(
    '@/lib/api/search-content'
  );

  const results = await Promise.all(
    unique.map(async (id) => {
      try {
        if (token) {
          const article = await getArticle(id, { token });
          return isPubliclyPublishedArticle(article) ? article : null;
        }
        const fromSearch = await fetchArticleByIdFromSearchApi(id);
        if (fromSearch) return fromSearch;
        return await getArticle(id, { token });
      } catch {
        return null;
      }
    }),
  );

  return results.filter((item): item is ArticleApiItem => item != null);
}

async function resolveArticlesForPlacements(
  placements: FeaturedContent[],
  articles: ArticleApiItem[],
  token?: string,
): Promise<ArticleApiItem[]> {
  const articlePlacements = placements.filter(
    (item) => item.content_type === 'article',
  );
  if (articlePlacements.length === 0) return articles;

  const byContentId = new Map<number, ArticleApiItem>();
  for (const article of articles) {
    const featuredId = resolveArticleFeaturedId(article);
    if (featuredId != null) byContentId.set(featuredId, article);
  }

  const missingIds = articlePlacements
    .map((placement) => placement.content_id)
    .filter((id) => !byContentId.has(id));

  if (missingIds.length === 0) return articles;

  const fetched = await fetchArticlesByContentIds(missingIds, token);
  const resolved = [...articles];
  for (const article of fetched) {
    const featuredId = resolveArticleFeaturedId(article);
    if (featuredId != null && !byContentId.has(featuredId)) {
      resolved.push(article);
      byContentId.set(featuredId, article);
    }
  }

  return resolved;
}

function sortByPosition(a: FeaturedContent, b: FeaturedContent): number {
  return a.position - b.position;
}

/** Hydrate featured blog placements into landing cards (position order). */
export async function hydrateFeaturedBlogCards(
  placements: FeaturedContent[],
): Promise<BlogStoryCard[]> {
  const blogPlacements = placements
    .filter((item) => item.content_type === 'blog')
    .sort(sortByPosition);

  if (blogPlacements.length === 0) return [];

  let blogs: BlogApiItem[] = [];
  try {
    blogs = await getPublishedBlogs();
  } catch (error) {
    console.error('[featured] Failed to load blogs for hydration:', error);
    return [];
  }

  const cards: BlogStoryCard[] = [];
  for (const placement of blogPlacements) {
    const blog = findBlogByContentId(blogs, placement.content_id);
    if (!blog) continue;
    const card = mapBlogItemToCard(blog);
    if (card) cards.push(card);
  }
  return cards;
}

/**
 * Hydrate Featured Youth Stories: blogs + articles in placement position order.
 * Podcasts are excluded (they use the separate podcasts strip).
 */
export async function hydrateFeaturedStoryCards(
  placements: FeaturedContent[],
  options?: { token?: string },
): Promise<BlogStoryCard[]> {
  const storyPlacements = placements
    .filter(
      (item) =>
        item.content_type === 'blog' || item.content_type === 'article',
    )
    .sort(sortByPosition);

  if (storyPlacements.length === 0) return [];

  const needsBlogs = storyPlacements.some((item) => item.content_type === 'blog');
  const needsArticles = storyPlacements.some(
    (item) => item.content_type === 'article',
  );
  const neededArticleIds = needsArticles
    ? new Set(
        storyPlacements
          .filter((item) => item.content_type === 'article')
          .map((item) => item.content_id),
      )
    : undefined;

  const [blogs, publishedArticles] = await Promise.all([
    needsBlogs
      ? getPublishedBlogs().catch((error) => {
          console.error('[featured] Failed to load blogs for hydration:', error);
          return [] as BlogApiItem[];
        })
      : Promise.resolve([] as BlogApiItem[]),
    needsArticles
      ? getPublishedArticles(options?.token, neededArticleIds)
      : Promise.resolve([] as ArticleApiItem[]),
  ]);

  const articles = needsArticles
    ? await resolveArticlesForPlacements(
        storyPlacements,
        publishedArticles,
        options?.token,
      )
    : [];

  const cards: BlogStoryCard[] = [];
  for (const placement of storyPlacements) {
    if (placement.content_type === 'blog') {
      const blog = findBlogByContentId(blogs, placement.content_id);
      if (!blog) continue;
      const card = mapBlogItemToCard(blog);
      if (card) cards.push(card);
      continue;
    }

    const article = findArticleByContentId(articles, placement.content_id);
    if (!article) continue;
    const card = mapArticleItemToCard({
      ...article,
      // Featured placement content_id is the canonical numeric id when list omits `id`.
      article_id: article.article_id ?? placement.content_id,
    });
    if (card) cards.push(card);
  }
  return cards;
}

/** Hydrate featured podcast placements into episode cards (position order). */
export async function hydrateFeaturedPodcastEpisodes(
  placements: FeaturedContent[],
  options?: { podcastItems?: PodcastApiItem[] },
): Promise<PodcastEpisode[]> {
  const podcastPlacements = placements
    .filter((item) => item.content_type === 'podcast')
    .sort(sortByPosition);

  if (podcastPlacements.length === 0) return [];

  let items = options?.podcastItems;
  if (items === undefined) {
    try {
      items = await fetchPodcastListing();
    } catch (error) {
      console.error('[featured] Failed to load podcasts for hydration:', error);
      return [];
    }
  }

  const episodes: PodcastEpisode[] = [];
  for (const [index, placement] of podcastPlacements.entries()) {
    const podcast = findPodcastByContentId(items, placement.content_id);
    if (!podcast) continue;
    const episode = mapPodcastItemToEpisode(podcast, index);
    if (episode) episodes.push(episode);
  }
  return episodes;
}

/**
 * Map placement rows to moderation featured table rows with hydrated titles.
 * Skips placements whose source content is missing.
 * Only calls blog / podcast / article APIs for content types present in placements.
 */
export async function hydrateModerationFeaturedItems(
  placements: FeaturedContent[],
  options?: { token?: string },
): Promise<ModerationFeaturedItem[]> {
  const usable = placements
    .filter(
      (item) =>
        item.content_type === 'blog' ||
        item.content_type === 'podcast' ||
        item.content_type === 'article',
    )
    .sort(sortByPosition);

  if (usable.length === 0) return [];

  const needsBlogs = usable.some((item) => item.content_type === 'blog');
  const needsPodcasts = usable.some((item) => item.content_type === 'podcast');
  const articleContentIds = usable
    .filter((item) => item.content_type === 'article')
    .map((item) => item.content_id);

  const [blogs, podcasts, articles] = await Promise.all([
    needsBlogs
      ? getPublishedBlogs().catch(() => [] as BlogApiItem[])
      : Promise.resolve([] as BlogApiItem[]),
    needsPodcasts
      ? fetchPodcastListing().catch(() => [] as PodcastApiItem[])
      : Promise.resolve([] as PodcastApiItem[]),
    articleContentIds.length > 0
      ? fetchArticlesByContentIds(articleContentIds, options?.token)
      : Promise.resolve([] as ArticleApiItem[]),
  ]);

  const articleLookups = articles.map((item) => ({
    stateName: firstNonEmpty(item.state_name, item.author_state),
    districtName: firstNonEmpty(item.district_name, item.author_district),
    stateId: item.author_state_id,
    districtId: item.author_district_id,
  }));
  const blogLookups = blogs.map((item) => ({
    stateId: item.author_state_id,
    districtId: item.author_city_id,
  }));

  // Articles may already have labels; blogs always prefer master ids.
  const [articleLocation, blogLocation] = await Promise.all([
    articleLookups.length > 0
      ? loadLocationContext(articleLookups)
      : Promise.resolve({ states: [], districts: [] }),
    blogLookups.length > 0
      ? loadLocationContext(blogLookups, { preferMasterIds: true })
      : Promise.resolve({ states: [], districts: [] }),
  ]);

  const districtById = new Map<number, (typeof articleLocation.districts)[number]>();
  const stateById = new Map<number, (typeof articleLocation.states)[number]>();
  for (const list of [articleLocation, blogLocation]) {
    for (const state of list.states) stateById.set(state.id, state);
    for (const district of list.districts) districtById.set(district.id, district);
  }
  const locationContext = {
    states: Array.from(stateById.values()),
    districts: Array.from(districtById.values()),
  };

  const items: ModerationFeaturedItem[] = [];

  for (const placement of usable) {
    if (placement.content_type === 'blog') {
      const blog = findBlogByContentId(blogs, placement.content_id);
      if (!blog) continue;
      const row = mapBlogToModerationRow(blog, 'approved', locationContext);
      if (!row) continue;
      items.push({
        id: row.id,
        featuredRecordId: placement.id,
        contentId: placement.content_id,
        title: row.title,
        contentType: 'written',
        typeLabel: row.typeLabel,
        submittedBy: row.submittedBy,
        position: placement.position,
        reviewHref: row.reviewHref,
        userType: row.userType,
        state: row.state,
        district: row.district,
        dateIso: row.dateIso,
        dateLabel: row.dateLabel,
      });
      continue;
    }

    if (placement.content_type === 'article') {
      const article = findArticleByContentId(articles, placement.content_id);
      if (!article) continue;
      const row = mapArticleToModerationRow(
        {
          ...article,
          article_id: article.article_id ?? placement.content_id,
        },
        'approved',
        locationContext,
      );
      if (!row) continue;
      items.push({
        id: row.id,
        featuredRecordId: placement.id,
        contentId: placement.content_id,
        title: row.title,
        contentType: 'article',
        typeLabel: row.typeLabel,
        submittedBy: row.submittedBy,
        position: placement.position,
        reviewHref: row.reviewHref,
        userType: row.userType,
        state: row.state,
        district: row.district,
        dateIso: row.dateIso ?? placement.approved_at ?? undefined,
        dateLabel:
          row.dateLabel !== '—'
            ? row.dateLabel
            : placement.approved_at
              ? formatBlogDate(placement.approved_at)
              : row.dateLabel,
      });
      continue;
    }

    const podcast = findPodcastByContentId(podcasts, placement.content_id);
    if (!podcast) continue;
    const row = mapPodcastToModerationRow(podcast);
    if (!row) continue;
    const id = resolvePodcastId(podcast);
    items.push({
      id: row.id,
      featuredRecordId: placement.id,
      contentId: placement.content_id,
      title: row.title,
      contentType: 'podcast',
      typeLabel: row.typeLabel,
      submittedBy: row.submittedBy,
      position: placement.position,
      reviewHref: buildModerationReviewHref('podcast', id),
      userType: row.userType,
      state: row.state,
      district: row.district,
      dateIso: row.dateIso,
      dateLabel: row.dateLabel,
    });
  }

  return items.map((item, index) => ({
    ...item,
    position: index + 1,
  }));
}

// --- Sync ---

/**
 * Sync Publishing Settings featured toggles with the placement API.
 */

export type SyncFeaturedPlacementResult = {
  /** Always null after post-featured: the row is created later by the queue consumer. */
  placement: FeaturedContent | null;
  /** True when a new placement was queued but is not confirmed in the database yet. */
  queued?: boolean;
  message: string;
};

export type SyncFeaturedPlacementOptions = {
  /** Portal user id string for `posted_by` / `featured_by`. */
  actorUserId?: string;
};

async function findExistingPlacement(
  contentType: FeaturedContentType,
  contentId: number,
): Promise<FeaturedContent | null> {
  const items = await listAllFeatured({
    content_type: contentType,
    category: featuredCategoryFor(contentType),
    include_expired: true,
  });
  return (
    items.find(
      (item) =>
        item.content_type === contentType && item.content_id === contentId,
    ) ?? null
  );
}

function nowApprovedAt(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function isFeaturedPlacementExpired(
  item: FeaturedContent,
  today = toFeaturedDateString(),
): boolean {
  return Boolean(item.to_date && item.to_date < today);
}

function isActivelyFeatured(item: FeaturedContent): boolean {
  return item.featured === true && !isFeaturedPlacementExpired(item);
}

function isHomepageFeaturedSlot(
  position: number,
  limit = FEATURED_ACTIVE_LIMIT_PER_TYPE,
): boolean {
  return Number.isFinite(position) && position >= 1 && position <= limit;
}

/** Active homepage slots of one bucket (`youth` stories, or `reels`). */
async function listActiveHomepageFeatured(
  options?: { token?: string; contentType?: FeaturedContentType },
): Promise<FeaturedContent[]> {
  const today = toFeaturedDateString();
  const contentType = options?.contentType ?? 'blog';
  const limit = featuredSlotLimitFor(contentType);
  try {
    const items = await listAllFeatured(
      {
        category: featuredCategoryFor(contentType),
        featured: true,
        include_expired: false,
        to_date: today,
      },
      undefined,
      undefined,
      { token: options?.token, revalidate: false },
    );
    return items
      .filter((item) => isHomepageFeaturedSlot(item.position, limit))
      .sort((a, b) => a.position - b.position);
  } catch {
    return [];
  }
}

/**
 * Free a homepage slot (1–3 for stories, 1–5 for reels) by unfeaturing whoever
 * currently holds it (unless it is the same content being assigned).
 * The bucket comes from `contentType`, else `except.content_type`, else stories.
 */
export async function clearFeaturedSlot(
  desiredPosition: number,
  featuredBy: string,
  options?: {
    token?: string;
    contentType?: FeaturedContentType;
    except?: { content_type: FeaturedContentType; content_id: number };
  },
): Promise<void> {
  const contentType =
    options?.contentType ?? options?.except?.content_type ?? 'blog';
  const limit = featuredSlotLimitFor(contentType);
  const position = Math.trunc(desiredPosition);
  if (!isHomepageFeaturedSlot(position, limit)) {
    throw new Error(`Featured position must be between 1 and ${limit}.`);
  }

  const active = await listActiveHomepageFeatured({
    token: options?.token,
    contentType,
  });
  const occupant = active.find((item) => {
    if (item.position !== position) return false;
    if (
      options?.except &&
      item.content_type === options.except.content_type &&
      item.content_id === options.except.content_id
    ) {
      return false;
    }
    return true;
  });

  if (!occupant) return;

  await toggleFeatured(
    {
      id: occupant.id,
      featured: false,
      featured_by: featuredBy,
    },
    { token: options?.token },
  );
}

/** @deprecated Use clearFeaturedSlot + createFeatured (post-featured). */
export async function assignFeaturedSlot(
  _placement: FeaturedContent,
  desiredPosition: number,
  featuredBy: string,
  options?: { token?: string },
): Promise<FeaturedContent> {
  await clearFeaturedSlot(desiredPosition, featuredBy, options);
  return _placement;
}

/** @deprecated Use clearFeaturedSlot + createFeatured (post-featured). */
export async function claimFeaturedPosition(
  placement: FeaturedContent,
  desiredPosition: number,
  featuredBy: string,
  options?: { token?: string },
): Promise<FeaturedContent> {
  return assignFeaturedSlot(
    placement,
    desiredPosition,
    featuredBy,
    options,
  );
}

/**
 * Create / remove a featured placement from Publishing Settings.
 * Adding always uses post-featured (never update-featured).
 * Homepage slots are 1–3; a taken slot is cleared then the new item is posted.
 * `publishStory` is handled separately by WP / podcast moderation APIs.
 */
export async function syncFeaturedPlacementFromSettings(
  row: ModerationSubmissionRow,
  settings: PublishingSettings,
  options?: SyncFeaturedPlacementOptions,
): Promise<SyncFeaturedPlacementResult> {
  const contentType = moderationContentTypeToFeatured(row.contentType);
  if (!contentType) {
    if (settings.featuredStory) {
      throw new Error('This content type cannot be featured.');
    }
    return {
      placement: null,
      message: `Draft publishing settings saved for “${row.title}”.`,
    };
  }

  const contentId = parseFeaturedContentId(row.sourceId);
  if (contentId === null) {
    if (settings.featuredStory) {
      throw new Error(
        'This item needs a numeric content id before it can be featured.',
      );
    }
    return {
      placement: null,
      message: `Draft publishing settings saved for “${row.title}”.`,
    };
  }

  const actorUserId = options?.actorUserId?.trim() || undefined;

  try {
    const existing = await findExistingPlacement(contentType, contentId);

    if (!settings.featuredStory) {
      if (existing) {
        await removeFeaturedPlacement(
          {
            id: existing.id,
            content_type: existing.content_type,
            content_id: existing.content_id,
            category: existing.category,
          },
          { featuredBy: actorUserId },
        );
        return {
          placement: null,
          message: `Removed “${row.title}” from featured placements.`,
        };
      }
      return {
        placement: null,
        message: `Draft publishing settings saved for “${row.title}”.`,
      };
    }

    const { from_date, to_date } = featuredDateRangeFromVisibleDays(
      settings.visibleDays,
    );
    const slotLimit = featuredSlotLimitFor(contentType);
    const positionRaw = Number(settings.featuredPosition);
    const position =
      Number.isFinite(positionRaw) &&
      isHomepageFeaturedSlot(positionRaw, slotLimit)
        ? Math.trunc(positionRaw)
        : undefined;

    if (position === undefined) {
      throw new Error(
        `Select a featured position between 1 and ${slotLimit}.`,
      );
    }

    if (!actorUserId) {
      throw new Error(
        'Sign in is required to feature content. Please refresh after signing in.',
      );
    }

    // Free the target slot if another item holds it.
    await clearFeaturedSlot(position, actorUserId, {
      except: { content_type: contentType, content_id: contentId },
    });

    // Soft-off this content's prior placement so post-featured can own the slot.
    if (existing && isActivelyFeatured(existing)) {
      await toggleFeatured({
        id: existing.id,
        featured: false,
        featured_by: actorUserId,
      });
    }

    const createPayload = {
      content_type: contentType,
      content_id: contentId,
      category: featuredCategoryFor(contentType),
      featured: true as const,
      from_date,
      to_date,
      position,
      posted_by: actorUserId,
      featured_by: actorUserId,
      approved_at: nowApprovedAt(),
    };

    // post-featured only queues the placement (RabbitMQ). Do not treat success as a created row.
    await createFeatured(createPayload);
    return {
      placement: null,
      queued: true,
      message: existing
        ? `Featured placement update for “${row.title}” was submitted. It will appear once processing completes.`
        : `“${row.title}” was submitted for featuring. It will appear once processing completes.`,
    };  } catch (error) {
    if (isFeaturedApiError(error)) {
      throw Object.assign(
        new Error(getFeaturedErrorMessage(error.error_code, error.message)),
        {
          status: error.status,
          error_code: error.error_code,
          errors: error.errors,
        },
      );
    }
    throw error;
  }
}

/** Look up an existing placement for a moderation row (for UI prefill). */
export async function findFeaturedPlacementForRow(
  row: ModerationSubmissionRow,
): Promise<FeaturedContent | null> {
  const contentType = moderationContentTypeToFeatured(row.contentType);
  if (!contentType) return null;
  const contentId = parseFeaturedContentId(row.sourceId);
  if (contentId === null) return null;
  try {
    return await findExistingPlacement(contentType, contentId);
  } catch {
    return null;
  }
}
