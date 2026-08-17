import { BLOG_PUBLISHED_STATUS } from "@/lib/api/blogs";
import { resolveBlogRouteId } from "@/lib/id-crypto/route-id";
import { fetchWithTimeout } from "@/lib/fetch-with-timeout";
import type { BlogApiItem } from "@/types/blog";

// --- Config ---

/**
 * ELK / search-api configuration (blogs platform parity).
 * Public read — no auth token required.
 */

function trimTrailingSlash(value: string): string {
  return value.replace(/\/$/, "");
}

export const SEARCH_API_BASE_URL = trimTrailingSlash(
  process.env.SEARCH_API_BASE_URL ??
    process.env.NEXT_PUBLIC_ELK_SEARCH_API_BASE_URL ??
    process.env.NEXT_PUBLIC_ELK_API_BASE_URL ??
    process.env.NEXT_PUBLIC_SEARCH_API_BASE_URL ??
    "https://search-api-beta.mybharats.in",
);

export const BLOG_PUBLISHED_ELK_STATUS = 1;

export function isSearchApiConfigured(): boolean {
  return Boolean(SEARCH_API_BASE_URL?.trim());
}

export function buildSearchApiUrl(path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${SEARCH_API_BASE_URL}${normalized}`;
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
    author_state: raw.author_state != null ? String(raw.author_state) : undefined,
    author_district:
      raw.author_district != null ? String(raw.author_district) : undefined,
    is_admin: optNum(raw.is_admin) ?? undefined,
    state: raw.state != null ? String(raw.state) : undefined,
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
      cache: "no-store",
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
    return isPublishedBlogItem(item) ? item : null;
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
