import { BLOG_PUBLISHED_STATUS } from "@/lib/api/blogs";
import { resolveBlogRouteId } from "@/lib/id-crypto/route-id";
import { fetchWithTimeout } from "@/lib/fetch-with-timeout";
import { resolveSearchApiBaseUrl } from "@/lib/env";
import {
  mapElkReelSourceToCommunityMoment,
  type ElkReelSource,
} from "@/lib/mappers/elk-reel-to-moment";
import type { CommunityMoment } from "@/data/moments";
import type { ArticleApiItem } from "@/types/articles";
import type { BlogApiItem } from "@/types/blog";

// --- Config ---

/**
 * ELK / search-api configuration (blogs platform parity).
 * Public read — no auth token required.
 */

export function getSearchApiBaseUrl(): string {
  return resolveSearchApiBaseUrl();
}

export const SEARCH_API_BASE_URL = getSearchApiBaseUrl();

export const BLOG_PUBLISHED_ELK_STATUS = 1;

export function isSearchApiConfigured(): boolean {
  return Boolean(getSearchApiBaseUrl());
}

export function buildSearchApiUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${getSearchApiBaseUrl()}${normalized}`;
}

// --- Server API ---

type ElkBlogRecord = {
  _source?: Record<string, unknown>;
};

type ElkBlogResponse = {
  statusCode?: number;
  total?: number;
  records?: ElkBlogRecord[];
  message?: string;
};

function optNum(value: unknown): number | null {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function optStateName(...values: unknown[]): string | undefined {
  for (const value of values) {
    if (value == null) continue;
    const name = String(value).trim();
    if (name && optNum(name) === null) return name;
  }
  return undefined;
}

function optStateId(...values: unknown[]): number | undefined {
  for (const value of values) {
    const id = optNum(value);
    if (id !== null && id > 0) return id;
  }
  return undefined;
}

/** Map ELK `_source` row → Success Stories `BlogApiItem`. */
export function mapElkBlogSourceToApiItem(
  raw: Record<string, unknown>,
): BlogApiItem | null {
  const blogId = optNum(raw.blog_id ?? raw.id);
  if (blogId == null || blogId <= 0) return null;

  const title = String(raw.blog_title ?? "").trim();
  if (!title) return null;

  const categoryIdRaw = raw.category_id;
  const categoryId =
    categoryIdRaw === undefined || categoryIdRaw === null || categoryIdRaw === ""
      ? ""
      : categoryIdRaw;
  const authorState = optStateName(
    raw.author_state_name,
    raw.author_state,
    raw.state_name,
    raw.state,
  );
  const authorStateId = optStateId(
    raw.author_state_id,
    raw.state_id,
    raw.author_state,
    raw.state,
  );

  return {
    blog_id: blogId,
    blog_title: title,
    blog_description: String(raw.blog_description ?? ""),
    category_id: categoryId as BlogApiItem["category_id"],
    category_name: String(raw.category_name ?? "").trim() || "Blog",
    blog_cover_image: String(raw.blog_cover_image ?? ""),
    posted_date: String(raw.posted_date ?? ""),
    blog_status: Number(raw.blog_status ?? 0),
    author_user_id:
      optNum(raw.author_user_id) ??
      (raw.author_user_id != null ? String(raw.author_user_id) : ""),
    author_user_mbp_id: String(raw.author_user_mbp_id ?? ""),
    author_name: String(raw.author_name ?? ""),
    blog_post_code: optNum(raw.blog_post_code) ?? 0,
    author_img: raw.author_img != null ? String(raw.author_img) : undefined,
    author_bio: raw.author_bio != null ? String(raw.author_bio) : undefined,
    author_address:
      raw.author_address != null ? String(raw.author_address) : undefined,
    author_state: authorState,
    author_state_id: authorStateId,
    author_district:
      raw.author_district != null ? String(raw.author_district) : undefined,
    is_admin: optNum(raw.is_admin) ?? undefined,
    state: authorState,
    district: raw.district != null ? String(raw.district) : undefined,
  };
}

function isPublishedBlogItem(item: BlogApiItem | null): item is BlogApiItem {
  return (
    !!item &&
    (item.blog_status === BLOG_PUBLISHED_STATUS ||
      item.blog_status === BLOG_PUBLISHED_ELK_STATUS)
  );
}

/**
 * Fetch a published blog by numeric id via ELK POST /blogs (blog frontend parity).
 */
export async function fetchBlogByIdFromSearchApi(
  blogId: number,
): Promise<BlogApiItem | null> {
  if (!isSearchApiConfigured() || !Number.isFinite(blogId) || blogId <= 0) {
    return null;
  }

  const payload = {
    page: 1,
    limit: 1,
    filters: { id: Math.trunc(blogId) },
    sort: [{ posted_date: { order: "desc" } }],
  };

  try {
    const response = await fetchWithTimeout(buildSearchApiUrl("/blogs"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/plain, */*",
      },
      body: JSON.stringify(payload),
      next: { revalidate: 300 },
    });

    if (!response.ok) {
      console.error(
        `[search-content] POST /blogs failed for id=${blogId}: ${response.status}`,
      );
      return null;
    }

    const body = (await response.json()) as ElkBlogResponse;
    const source = body.records?.[0]?._source;
    if (!source || typeof source !== "object") return null;

    const item = mapElkBlogSourceToApiItem(source);
    return item;
  } catch (error) {
    console.error(`[search-content] Failed to fetch blog id=${blogId}:`, error);
    return null;
  }
}

/**
 * Resolve an encoded public slug to a blog via decrypt → ELK fetch.
 */
export async function fetchBlogByPublicSlug(
  slug: string,
): Promise<BlogApiItem | null> {
  const blogId = resolveBlogRouteId(slug);
  if (!blogId) return null;
  return fetchBlogByIdFromSearchApi(blogId);
}

// --- ELK Article API ---

export type ElkArticleFilters = {
  article_id?: number;
  category_id?: number[];
  author_state_id?: number[];
  author_district_id?: number[];
  tag_ids?: number[];
  from_date?: string;
  to_date?: string;
};

export type ElkArticleListParams = {
  page?: number;
  limit?: number;
  sort?: Array<Record<string, unknown>>;
  /** ELK filters object (ID-based). Sent as `filters` in the POST body. */
  filters?: ElkArticleFilters;
};

export type ElkArticleRecord = {
  _source?: Record<string, unknown>;
};

export type ElkArticleResponse = {
  statusCode?: number;
  total?: number;
  records?: Array<ElkArticleRecord | Record<string, unknown>>;
  data?: Array<Record<string, unknown>>;
  message?: string;
};

export type ElkDropdownParams = {
  limit?: number;
  after_key?: string | null;
};

/** Map ELK article `_source` row → Success Stories `ArticleApiItem`. */
export function mapElkArticleSourceToApiItem(
  raw: Record<string, unknown>,
): ArticleApiItem | null {
  const articleId = optNum(raw.article_id ?? raw.id);
  const title = String(raw.article_title ?? raw.title ?? "").trim();
  if (!title) return null;

  const categoryIdRaw = raw.category_id;
  const categoryId =
    categoryIdRaw === undefined || categoryIdRaw === null || categoryIdRaw === ""
      ? undefined
      : Number(categoryIdRaw) || undefined;

  const shortDesc = String(
    raw.short_description ??
      raw.shortDescription ??
      raw.article_summary ??
      raw.summary ??
      "",
  ).trim();

  return {
    id: raw.id != null ? String(raw.id) : (articleId != null ? String(articleId) : undefined),
    article_id: articleId != null ? articleId : undefined,
    title,
    article_title: title,
    summary: shortDesc,
    article_summary: shortDesc,
    content: String(raw.article_description ?? raw.content ?? ""),
    article_description: String(raw.article_description ?? raw.content ?? ""),
    category: String(raw.category_name ?? raw.category ?? "").trim() || undefined,
    category_name: String(raw.category_name ?? raw.category ?? "").trim() || undefined,
    category_id: categoryId,
    tag_name: String(raw.tag_name ?? "").trim() || undefined,
    tags: Array.isArray(raw.tags) ? (raw.tags as ArticleApiItem["tags"]) : undefined,
    author_name: String(raw.author_name ?? raw.authorName ?? "").trim() || undefined,
    authorName: String(raw.author_name ?? raw.authorName ?? "").trim() || undefined,
    author_user_id: optNum(raw.author_user_id) ?? undefined,
    author_img: raw.author_img != null ? String(raw.author_img) : undefined,
    author_bio: raw.author_bio != null ? String(raw.author_bio) : undefined,
    author_state: raw.author_state != null ? String(raw.author_state) : (raw.state != null ? String(raw.state) : undefined),
    author_district: raw.author_district != null ? String(raw.author_district) : (raw.district != null ? String(raw.district) : undefined),
    author_state_id: optNum(raw.author_state_id) ?? undefined,
    author_district_id: optNum(raw.author_district_id) ?? undefined,
    article_upload_path: raw.article_upload_path != null ? String(raw.article_upload_path) : undefined,
    article_cover_image: raw.article_cover_image != null ? String(raw.article_cover_image) : (raw.cover_image != null ? String(raw.cover_image) : undefined),
    cover_image: raw.cover_image != null ? String(raw.cover_image) : (raw.article_cover_image != null ? String(raw.article_cover_image) : undefined),
    posted_date: String(raw.posted_date ?? raw.published_at ?? raw.created_at ?? ""),
    publishedAt: raw.published_at != null ? String(raw.published_at) : (raw.posted_date != null ? String(raw.posted_date) : undefined),
    article_status: optNum(raw.article_status ?? raw.status) ?? 1,
    status: raw.status != null ? (typeof raw.status === "number" ? raw.status : String(raw.status)) : 1,
  };
}

export function isPublishedArticleItem(
  item: ArticleApiItem | null,
): item is ArticleApiItem {
  if (!item) return false;
  const statusNum =
    typeof item.article_status === "number"
      ? item.article_status
      : Number(item.status);
  const statusStr = String(item.status ?? item.article_status ?? "")
    .toLowerCase()
    .trim();

  // Explicitly reject drafts, pending, and rejected items
  if (
    statusNum === 0 ||
    statusNum === 4 ||
    statusNum === 3 ||
    statusNum === 2 ||
    statusStr === "draft" ||
    statusStr === "pending" ||
    statusStr === "rejected"
  ) {
    return false;
  }

  return (
    statusNum === 1 ||
    statusStr === "published" ||
    statusStr === "1" ||
    Boolean(item.publishedAt)
  );
}

export type ElkListPage<T> = {
  items: T[];
  total: number;
};

/**
 * Normalize a name filter (single value or array) into the payload shape:
 * omit when empty, single string when one value, array when multiple.
 */
function normalizeNameFilter(
  value: string | string[] | undefined,
): string | string[] | undefined {
  if (value == null) return undefined;
  const items = (Array.isArray(value) ? value : [value])
    .map((entry) => entry.trim())
    .filter(Boolean);
  if (items.length === 0) return undefined;
  return items.length === 1 ? items[0] : items;
}

/**
 * Build the ELK `filters` object, keeping only fields that have values.
 * Returns undefined when nothing is set so the key is omitted from the body.
 */
function compactElkArticleFilters(
  filters: ElkArticleFilters | undefined,
): ElkArticleFilters | undefined {
  if (!filters) return undefined;

  const out: ElkArticleFilters = {};
  if (typeof filters.article_id === "number") out.article_id = filters.article_id;
  if (filters.category_id && filters.category_id.length > 0) {
    out.category_id = filters.category_id;
  }
  if (filters.author_state_id && filters.author_state_id.length > 0) {
    out.author_state_id = filters.author_state_id;
  }
  if (filters.author_district_id && filters.author_district_id.length > 0) {
    out.author_district_id = filters.author_district_id;
  }
  if (filters.tag_ids && filters.tag_ids.length > 0) {
    out.tag_ids = filters.tag_ids;
  }
  const fromDate = (filters.from_date ?? "").trim();
  const toDate = (filters.to_date ?? "").trim();
  if (fromDate) out.from_date = fromDate;
  if (toDate) out.to_date = toDate;

  return Object.keys(out).length > 0 ? out : undefined;
}

/**
 * Fetch one published-article page from ELK (POST /articles `{ page, limit }`).
 */
export async function fetchArticlesPageFromSearchApi(
  params?: ElkArticleListParams,
): Promise<ElkListPage<ArticleApiItem>> {
  if (!isSearchApiConfigured()) {
    return { items: [], total: 0 };
  }

  const filters = compactElkArticleFilters(params?.filters);
  const payload = {
    page: params?.page ?? 1,
    limit: params?.limit ?? 10,
    sort: params?.sort ?? [{ published_at: "desc" }],
    ...(filters ? { filters } : {}),
  };

  try {
    const response = await fetchWithTimeout(buildSearchApiUrl("/articles"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/plain, */*",
      },
      body: JSON.stringify(payload),
      next: { revalidate: 300 },
    });

    if (!response.ok) {
      console.error(`[search-content] POST /articles failed: ${response.status}`);
      return { items: [], total: 0 };
    }

    const body = (await response.json()) as ElkArticleResponse;
    const records = body.records ?? body.data ?? [];
    if (!Array.isArray(records)) return { items: [], total: 0 };

    const items: ArticleApiItem[] = [];
    for (const record of records) {
      const source =
        record && typeof record === "object" && "_source" in record && record._source
          ? (record._source as Record<string, unknown>)
          : (record as Record<string, unknown>);
      if (source && typeof source === "object") {
        const item = mapElkArticleSourceToApiItem(source);
        if (item && isPublishedArticleItem(item)) {
          items.push(item);
        }
      }
    }
    const total = Number(body.total);
    return {
      items,
      total: Number.isFinite(total) && total >= 0 ? total : items.length,
    };
  } catch (error) {
    console.error("[search-content] Failed to fetch articles from ELK:", error);
    return { items: [], total: 0 };
  }
}

/**
 * Fetch published articles from ELK search API (POST /articles).
 */
export async function fetchArticlesFromSearchApi(
  params?: ElkArticleListParams,
): Promise<ArticleApiItem[]> {
  const page = await fetchArticlesPageFromSearchApi(params);
  return page.items;
}

type ElkBlogListParams = {
  page?: number;
  limit?: number;
  /** Range filter — From date (YYYY-MM-DD). */
  from_date?: string;
  /** Range filter — To date (YYYY-MM-DD). */
  to_date?: string;
  /** Author state name(s) — single value or array. */
  author_state?: string | string[];
  /** Author district name(s) — single value or array. */
  author_district?: string | string[];
  /** Category name(s) — single value or array. */
  category_name?: string | string[];
};

/**
 * Fetch one published-blog page from ELK (POST /blogs `{ page, limit }`).
 */
export async function fetchBlogsPageFromSearchApi(
  params?: ElkBlogListParams,
): Promise<ElkListPage<BlogApiItem>> {
  if (!isSearchApiConfigured()) {
    return { items: [], total: 0 };
  }

  const fromDate = (params?.from_date ?? "").trim();
  const toDate = (params?.to_date ?? "").trim();
  const authorState = normalizeNameFilter(params?.author_state);
  const authorDistrict = normalizeNameFilter(params?.author_district);
  const categoryName = normalizeNameFilter(params?.category_name);
  const payload = {
    page: params?.page ?? 1,
    limit: params?.limit ?? 10,
    sort: [{ posted_date: { order: "desc" } }],
    ...(fromDate ? { from_date: fromDate } : {}),
    ...(toDate ? { to_date: toDate } : {}),
    ...(authorState ? { author_state: authorState } : {}),
    ...(authorDistrict ? { author_district: authorDistrict } : {}),
    ...(categoryName ? { category_name: categoryName } : {}),
  };

  try {
    const response = await fetchWithTimeout(buildSearchApiUrl("/blogs"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/plain, */*",
      },
      body: JSON.stringify(payload),
      next: { revalidate: 300 },
    });

    if (!response.ok) {
      console.error(`[search-content] POST /blogs failed: ${response.status}`);
      return { items: [], total: 0 };
    }

    const body = (await response.json()) as ElkBlogResponse;
    const records = body.records ?? [];
    if (!Array.isArray(records)) return { items: [], total: 0 };

    const items: BlogApiItem[] = [];
    for (const record of records) {
      const source = record?._source;
      if (!source || typeof source !== "object") continue;
      const item = mapElkBlogSourceToApiItem(source);
      if (item && isPublishedBlogItem(item)) items.push(item);
    }
    const total = Number(body.total);
    return {
      items,
      total: Number.isFinite(total) && total >= 0 ? total : items.length,
    };
  } catch (error) {
    console.error("[search-content] Failed to fetch blogs from ELK:", error);
    return { items: [], total: 0 };
  }
}

const ELK_ARTICLE_PAGE_SIZE = 50;
const ELK_ARTICLE_MAX_PAGES = 100;

/**
 * Walk ELK article pages so Journeys › Article can paginate the full catalog.
 */
export async function fetchAllArticlesFromSearchApi(
  params?: Omit<ElkArticleListParams, "page" | "limit">,
): Promise<ArticleApiItem[]> {
  if (!isSearchApiConfigured()) return [];

  const all: ArticleApiItem[] = [];
  const seen = new Set<string>();

  for (let page = 1; page <= ELK_ARTICLE_MAX_PAGES; page += 1) {
    const batch = await fetchArticlesFromSearchApi({
      ...params,
      page,
      limit: ELK_ARTICLE_PAGE_SIZE,
      sort: params?.sort ?? [{ published_at: "desc" }],
    });
    if (batch.length === 0) break;

    let added = 0;
    for (const item of batch) {
      const id = String(item.article_id ?? item.id ?? "").trim();
      if (!id || seen.has(id)) continue;
      seen.add(id);
      all.push(item);
      added += 1;
    }

    if (added === 0 || batch.length < ELK_ARTICLE_PAGE_SIZE) break;
  }

  return all;
}

/**
 * Fetch a single published article from ELK search API by article_id.
 */
export async function fetchArticleByIdFromSearchApi(
  articleId: number,
): Promise<ArticleApiItem | null> {
  if (!isSearchApiConfigured() || !Number.isFinite(articleId) || articleId <= 0) {
    return null;
  }

  const items = await fetchArticlesFromSearchApi({
    page: 1,
    limit: 1,
    filters: { article_id: Math.trunc(articleId) },
  });

  return items[0] ?? null;
}

/**
 * Fetch ELK article dropdown tags list (POST /articles/dropdown/tags).
 */
export async function fetchArticleDropdownTags(
  params?: ElkDropdownParams,
): Promise<unknown> {
  if (!isSearchApiConfigured()) return [];
  try {
    const response = await fetchWithTimeout(
      buildSearchApiUrl("/articles/dropdown/tags"),
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          limit: params?.limit ?? 10,
          after_key: params?.after_key ?? null,
        }),
        next: { revalidate: 300 },
      },
    );
    if (!response.ok) return [];
    return await response.json();
  } catch {
    return [];
  }
}

/**
 * Fetch ELK article dropdown categories list (POST /articles/dropdown/categories).
 */
export async function fetchArticleDropdownCategories(
  params?: ElkDropdownParams,
): Promise<unknown> {
  if (!isSearchApiConfigured()) return [];
  try {
    const response = await fetchWithTimeout(
      buildSearchApiUrl("/articles/dropdown/categories"),
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          limit: params?.limit ?? 10,
          after_key: params?.after_key ?? null,
        }),
        next: { revalidate: 300 },
      },
    );
    if (!response.ok) return [];
    return await response.json();
  } catch {
    return [];
  }
}

// --- ELK Reels API (POST /reels_list) ---

export type ElkReelListParams = {
  page?: number;
  limit?: number;
  from_date?: string;
  to_date?: string;
  /** Creator state name(s). */
  creator_state?: string | string[];
  /** Creator district name(s). */
  creator_district?: string | string[];
  /** Category name(s). */
  category_name?: string | string[];
};

type ElkReelRecord = {
  _source?: ElkReelSource;
};

type ElkReelListResponse = {
  statusCode?: number;
  total?: number;
  records?: ElkReelRecord[];
  items?: ElkReelSource[];
  reels?: ElkReelSource[];
  message?: string;
};

function extractElkReelSources(body: ElkReelListResponse): ElkReelSource[] {
  if (Array.isArray(body.records)) {
    return body.records
      .map((record) => record?._source)
      .filter((source): source is ElkReelSource =>
        Boolean(source && typeof source === "object"),
      );
  }
  if (Array.isArray(body.items)) {
    return body.items.filter(
      (item): item is ElkReelSource => Boolean(item && typeof item === "object"),
    );
  }
  if (Array.isArray(body.reels)) {
    return body.reels.filter(
      (item): item is ElkReelSource => Boolean(item && typeof item === "object"),
    );
  }
  return [];
}

/**
 * Fetch published reels from ELK (POST /reels_list).
 * Public read — no auth. Used by Moments strip and Journeys › Reels.
 */
export async function fetchReelsPageFromSearchApi(
  params?: ElkReelListParams,
): Promise<ElkListPage<CommunityMoment>> {
  if (!isSearchApiConfigured()) {
    return { items: [], total: 0 };
  }

  const fromDate = (params?.from_date ?? "").trim();
  const toDate = (params?.to_date ?? "").trim();
  const creatorState = normalizeNameFilter(params?.creator_state);
  const creatorDistrict = normalizeNameFilter(params?.creator_district);
  const categoryName = normalizeNameFilter(params?.category_name);
  const payload = {
    page: params?.page ?? 1,
    limit: params?.limit ?? 4,
    sort: [{ published_at: { order: "desc" } }],
    ...(fromDate ? { from_date: fromDate } : {}),
    ...(toDate ? { to_date: toDate } : {}),
    ...(creatorState ? { creator_state: creatorState } : {}),
    ...(creatorDistrict ? { creator_district: creatorDistrict } : {}),
    ...(categoryName ? { category_name: categoryName } : {}),
  };

  try {
    const response = await fetchWithTimeout(buildSearchApiUrl("/reels_list"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/plain, */*",
      },
      body: JSON.stringify(payload),
      next: { revalidate: 300 },
    });

    if (!response.ok) {
      console.error(
        `[search-content] POST /reels_list failed: ${response.status}`,
      );
      return { items: [], total: 0 };
    }

    const body = (await response.json()) as ElkReelListResponse;
    const sources = extractElkReelSources(body);
    const items: CommunityMoment[] = [];
    for (const source of sources) {
      const moment = mapElkReelSourceToCommunityMoment(source);
      if (moment) items.push(moment);
    }
    const total = Number(body.total);
    return {
      items,
      total: Number.isFinite(total) && total >= 0 ? total : items.length,
    };
  } catch (error) {
    console.error("[search-content] Failed to fetch reels from ELK:", error);
    return { items: [], total: 0 };
  }
}
