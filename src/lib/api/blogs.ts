/**
 * Blog listing, CDN config, landing sections, cover uploads, and browser detail fetch.
 */
import { APP_API_BASE_URL, BLOG_CDN_BASE_URL as SHARED_BLOG_CDN_BASE_URL } from '@/constants/constants';
import {
  fetchAllArticlesFromSearchApi,
  fetchArticlesFromSearchApi,
  fetchArticlesPageFromSearchApi,
  fetchBlogByIdFromSearchApi,
  fetchBlogsPageFromSearchApi,
} from '@/lib/api/search-content';
import { fetchBlogDetailsById } from '@/lib/api/blog-moderation';
import { fetchWithTimeout } from '@/lib/fetch-with-timeout';
import {
  encodeBlogIdParam,
  isStaticStorySlug,
  resolveBlogIdParam,
  resolveBlogRouteId,
} from '@/lib/id-crypto';
import { readAuthToken } from '@/lib/auth-token';
import { resolvePresignedObjectFileName } from '@/lib/media/s3-file-name';
import { mapBlogItemToDetailContent } from '@/lib/mappers/blog-to-detail';
import { mapArticleItemToCard } from '@/lib/mappers/article-to-story';
import { WRITTEN_CATEGORY_IDS } from '@/lib/mappers/written-story-to-article';
import {
  resolveDistrictIdByName,
  resolveStateIdByName,
} from '@/lib/mappers/location-context';
import {
  fetchMasterDistrictsForStates,
  fetchMasterStates,
} from '@/lib/api/states-districts';
import type { ElkArticleFilters } from '@/lib/api/search-content';
import { mapBlogItemsToCards } from '@/lib/mappers/blog-to-story';
import { getDetailByTypeAndId, getAllDetailIds } from '@/lib/detail-content';
import { compressImageForUpload } from '@/utils/compressImageForUpload';
import { getCdnAssetUrl } from '@/utils/cdn';
import type { BlogApiItem, BlogListingResponse, BlogStoryCard, ChangeStorySideCard } from '@/types/blog';
import type { DetailPageContent } from '@/types/detail';

// --- Config (env, URLs, constants) ---

const BLOG_CDN_BASE_RAW = SHARED_BLOG_CDN_BASE_URL;

export const BLOG_CDN_BASE = BLOG_CDN_BASE_RAW.replace(/\/$/, '');

export const BLOG_LISTING_PATH = '/blogs/wp-content/uploads/blog_listing.json';

export const BLOG_LISTING_URL =
  process.env.NEXT_PUBLIC_BLOG_LISTING_URL ??
  `${BLOG_CDN_BASE}${BLOG_LISTING_PATH}`;

export const BLOG_REVALIDATE_SECONDS = Number(
  process.env.BLOG_REVALIDATE_SECONDS ?? 300,
);

export const BLOG_PUBLISHED_STATUS = 1;

/** Fallback category label when WP omits `category_name`. */
export const DEFAULT_BLOG_TAG = 'Blog';

export const BLOG_DESCRIPTION_MAX_LENGTH = 100;

/** Default cover when API omits `blog_cover_image` — Success Stories CDN assets. */
export const BLOG_FALLBACK_IMAGE = getCdnAssetUrl('featured/story-1.jpg');

/** How many cards each landing section consumes from the listing. */
export const BLOG_SECTION_LIMITS = {
  featured: Number(process.env.BLOG_FEATURED_LIMIT ?? 3),
  changeSide: Number(process.env.BLOG_CHANGE_SIDE_LIMIT ?? 2),
} as const;

export const BLOG_DETAIL_PATH_PATTERN =
  process.env.NEXT_PUBLIC_BLOG_DETAIL_PATH_PATTERN ??
  '/stories/{id}';

const BLOG_EXTERNAL_DETAIL_URL =
  process.env.NEXT_PUBLIC_BLOG_EXTERNAL_DETAIL_URL ?? '';

const BLOG_IMAGES_FOLDER = 'blogs/blog_images';
const ARTICLE_IMAGES_FOLDER = 'articles';

const SIDE_VARIANTS = ['lavender', 'blue'] as const;

export type BlogSectionData = {
  featured: BlogStoryCard[];
  changeFeatured: BlogStoryCard | undefined;
  changeSide: ChangeStorySideCard[];
  journeys: BlogStoryCard[];
};

export function getBlogCdnHostname(): string {
  try {
    return new URL(BLOG_CDN_BASE).hostname;
  } catch {
    throw new Error(`Invalid blog CDN base URL: ${BLOG_CDN_BASE}`);
  }
}

/** Join CDN base with a relative API path (e.g. blog_cover_image). */
export function buildCdnUrl(path: string, fallback = BLOG_FALLBACK_IMAGE): string {
  if (!path) return fallback;
  if (path.startsWith('http://') || path.startsWith('https://')) return path;

  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${BLOG_CDN_BASE}${normalized}`;
}

/** Public `/stories/{id}` segment — obfuscated when id is numeric. */
export function publicBlogRouteSegment(id: string | number): string {
  const numeric = resolveBlogIdParam(String(id));
  if (numeric > 0) return encodeBlogIdParam(numeric);
  const raw = String(id).trim();
  return raw ? encodeURIComponent(raw) : "";
}

/** Build the detail-page href for a blog card — one function, all sections. */
export function buildBlogDetailHref(blog: {
  id: string;
  blogPostCode?: number;
}): string {
  if (BLOG_EXTERNAL_DETAIL_URL && blog.blogPostCode) {
    return BLOG_EXTERNAL_DETAIL_URL.replace(
      '{postCode}',
      String(blog.blogPostCode),
    );
  }

  const publicId = publicBlogRouteSegment(blog.id);
  const numericId = resolveBlogIdParam(blog.id);
  const postCode = String(
    blog.blogPostCode ?? (numericId > 0 ? numericId : blog.id),
  );
  return BLOG_DETAIL_PATH_PATTERN.replace('{id}', publicId).replace(
    '{postCode}',
    postCode,
  );
}

// --- Server API (listing & detail) ---

export async function fetchBlogListing(): Promise<BlogListingResponse> {
  const response = await fetchWithTimeout(BLOG_LISTING_URL, {
    next: { revalidate: BLOG_REVALIDATE_SECONDS },
  });

  if (!response.ok) {
    throw new Error(`Blog listing request failed with status ${response.status}`);
  }

  return response.json() as Promise<BlogListingResponse>;
}

export async function getPublishedBlogs(): Promise<BlogApiItem[]> {
  const listing = await fetchBlogListing();
  return (listing.blogs ?? []).filter(
    (item) => item.blog_status === BLOG_PUBLISHED_STATUS,
  );
}

export async function getBlogById(id: string): Promise<BlogApiItem | null> {
  const blogId = resolveBlogRouteId(id);
  if (!blogId) return null;

  try {
    const fromSearch = await fetchBlogByIdFromSearchApi(blogId);
    if (fromSearch) return fromSearch;
  } catch {
    // Fall through
  }

  try {
    const blogs = await getPublishedBlogs();
    const fromListing = blogs.find((item) => item.blog_id === blogId);
    if (fromListing) return fromListing;
  } catch {
    // Fall through
  }

  return null;
}

export async function getBlogStoryCards(): Promise<BlogStoryCard[]> {
  try {
    const listing = await fetchBlogListing();
    return mapBlogItemsToCards(listing.blogs ?? []);
  } catch (error) {
    console.error('[blogs] Failed to load blog listing:', error);
    return [];
  }
}

export async function getStoryDetailContent(
  id: string,
  options?: { token?: string },
): Promise<DetailPageContent | null> {
  const staticContent = getDetailByTypeAndId('story', id);
  if (staticContent) return staticContent;

  if (isStaticStorySlug(id)) {
    return getDetailByTypeAndId('story', id);
  }

  const blogId = resolveBlogRouteId(id);
  if (!blogId) return null;

  try {
    let blog = await getBlogById(id);
    if (!blog) {
      blog = await fetchBlogDetailsById(blogId, { token: options?.token });
    }
    if (!blog) return null;

    let blogs: BlogApiItem[] = [blog];
    try {
      const relatedBlogs = await getPublishedBlogs();
      blogs = [
        blog,
        ...relatedBlogs.filter((item) => item.blog_id !== blog!.blog_id),
      ];
    } catch (listingError) {
      console.error('[blogs] Listing unavailable for detail lookup:', listingError);
    }

    return mapBlogItemToDetailContent(blog, blogs);
  } catch (error) {
    console.error(`[blogs] Failed to load story detail for id=${id}:`, error);
    return null;
  }
}

export async function getAllStoryDetailIds(): Promise<string[]> {
  const staticIds = getAllDetailIds('story');

  try {
    const blogs = await getPublishedBlogs();
    const blogIds = blogs.map((item) => encodeBlogIdParam(item.blog_id));
    return [...new Set([...staticIds, ...blogIds])];
  } catch {
    return staticIds;
  }
}

/** Fetch ELK articles for Stories Creating Change section, with fallback to blogs. */
export async function getCreatingChangeStoryCards(): Promise<BlogStoryCard[]> {
  try {
    const cards = await getJourneyArticleStoryCards({ limit: 10 });
    if (cards.length > 0) {
      return cards;
    }
  } catch (error) {
    console.error(
      '[change-section] Failed to load ELK articles for Creating Change:',
      error,
    );
  }
  return getBlogStoryCards();
}

/** Names (single or array) → trimmed, non-empty list. */
function toNameList(value?: string | string[]): string[] {
  if (value == null) return [];
  return (Array.isArray(value) ? value : [value])
    .map((entry) => entry.trim())
    .filter(Boolean);
}

/** Category names → numeric ids via the stable UI category map (omit unknowns). */
function resolveCategoryIds(categories: string[]): number[] {
  const ids: number[] = [];
  for (const name of categories) {
    const id = WRITTEN_CATEGORY_IDS[name];
    if (typeof id === 'number' && id > 0) ids.push(id);
  }
  return Array.from(new Set(ids));
}

/**
 * Resolve the landing article filters (names from the UI) into the ELK
 * `filters` object (ID-based). Unresolvable names are omitted — the client-side
 * filter still narrows the visible cards, so the UI never shows wrong data.
 */
async function buildElkArticleFilters(options: {
  from_date?: string;
  to_date?: string;
  author_state?: string | string[];
  author_district?: string | string[];
  category_name?: string | string[];
}): Promise<ElkArticleFilters> {
  const filters: ElkArticleFilters = {};

  const categoryIds = resolveCategoryIds(toNameList(options.category_name));
  if (categoryIds.length > 0) filters.category_id = categoryIds;

  const stateNames = toNameList(options.author_state);
  const districtNames = toNameList(options.author_district);

  if (stateNames.length > 0) {
    const masterStates = await fetchMasterStates();
    const stateIds = stateNames
      .map((name) => resolveStateIdByName(masterStates, name))
      .filter((id): id is number => typeof id === 'number' && id > 0);
    if (stateIds.length > 0) {
      filters.author_state_id = Array.from(new Set(stateIds));

      if (districtNames.length > 0) {
        const masterDistricts = await fetchMasterDistrictsForStates(stateIds);
        const districtIds = districtNames
          .map((name) => resolveDistrictIdByName(masterDistricts, name))
          .filter((id): id is number => typeof id === 'number' && id > 0);
        if (districtIds.length > 0) {
          filters.author_district_id = Array.from(new Set(districtIds));
        }
      }
    }
  }

  const fromDate = (options.from_date ?? '').trim();
  const toDate = (options.to_date ?? '').trim();
  if (fromDate) filters.from_date = fromDate;
  if (toDate) filters.to_date = toDate;

  return filters;
}

/** Published articles for Journeys › Article — ELK search API only. */
export async function getJourneyArticlePage(options: {
  page: number;
  limit: number;
  from_date?: string;
  to_date?: string;
  author_state?: string | string[];
  author_district?: string | string[];
  category_name?: string | string[];
}): Promise<{ items: BlogStoryCard[]; total: number }> {
  const filters = await buildElkArticleFilters(options);

  const { items, total } = await fetchArticlesPageFromSearchApi({
    page: options.page,
    limit: options.limit,
    sort: [{ published_at: 'desc' }],
    ...(Object.keys(filters).length > 0 ? { filters } : {}),
  });
  return {
    items: items
      .map(mapArticleItemToCard)
      .filter((card): card is BlogStoryCard => card !== null),
    total,
  };
}

/** Published blogs for Journeys › Blog (one ELK page: `{ page, limit }`). */
export async function getJourneyBlogPage(options: {
  page: number;
  limit: number;
  from_date?: string;
  to_date?: string;
  author_state?: string | string[];
  author_district?: string | string[];
  category_name?: string | string[];
}): Promise<{ items: BlogStoryCard[]; total: number }> {
  const { items, total } = await fetchBlogsPageFromSearchApi({
    page: options.page,
    limit: options.limit,
    from_date: options.from_date,
    to_date: options.to_date,
    author_state: options.author_state,
    author_district: options.author_district,
    category_name: options.category_name,
  });
  return {
    items: mapBlogItemsToCards(items),
    total,
  };
}

/** Published articles for Journeys › Article (articles API when signed in). */
export async function getJourneyArticleStoryCards(options?: {
  limit?: number;
}): Promise<BlogStoryCard[]> {
  const { listPublishedArticlesPage } = await import('@/lib/api/articles');
  if (options?.limit != null) {
    const published = await listPublishedArticlesPage({
      page: 1,
      limit: options.limit,
    });
    if (published) {
      return published.data
        .map(mapArticleItemToCard)
        .filter((card): card is BlogStoryCard => card !== null);
    }
  }

  const elkArticles =
    options?.limit != null
      ? await fetchArticlesFromSearchApi({
          page: 1,
          limit: options.limit,
          sort: [{ published_at: 'desc' }],
        })
      : await fetchAllArticlesFromSearchApi({
          sort: [{ published_at: 'desc' }],
        });
  return elkArticles
    .map(mapArticleItemToCard)
    .filter((card): card is BlogStoryCard => card !== null);
}

/** Split articles for the Stories Creating Change section. */
export function distributeChangeStories(
  stories: BlogStoryCard[],
): {
  changeFeatured: BlogStoryCard | undefined;
  changeSide: ChangeStorySideCard[];
} {
  const { changeSide: changeSideLimit } = BLOG_SECTION_LIMITS;
  return {
    changeFeatured: stories[0],
    changeSide: stories
      .slice(1, 1 + changeSideLimit)
      .map((story, index) => ({
        ...story,
        variant: SIDE_VARIANTS[index] ?? 'blue',
      })),
  };
}

/** Split listing data into the landing sections that consume blogs. */
export function distributeBlogStories(
  stories: BlogStoryCard[],
): BlogSectionData {
  const { featured: featuredLimit, changeSide: changeSideLimit } =
    BLOG_SECTION_LIMITS;

  return {
    featured: stories.slice(0, featuredLimit),
    changeFeatured: stories[0],
    changeSide: stories
      .slice(1, 1 + changeSideLimit)
      .map((story, index) => ({
        ...story,
        variant: SIDE_VARIANTS[index] ?? 'blue',
      })),
    journeys: stories,
  };
}

// --- Browser client ---

/** Browser-side blog listing (CDN JSON). Safe when SSR cannot egress. */
export async function fetchBlogStoryCardsInBrowser(): Promise<BlogStoryCard[]> {
  try {
    const response = await fetch(BLOG_LISTING_URL, {
      headers: { Accept: 'application/json' },
    });

    if (!response.ok) {
      throw new Error(`Blog listing request failed with status ${response.status}`);
    }

    const listing = (await response.json()) as BlogListingResponse;
    return mapBlogItemsToCards(listing.blogs ?? []);
  } catch (error) {
    console.error('[blogs] Browser listing failed:', error);
    return [];
  }
}

export async function fetchStoryDetailFromElkInBrowser(
  id: string,
): Promise<DetailPageContent | null> {
  const blogId = resolveBlogRouteId(id);
  if (!blogId) return null;

  const blog = await fetchBlogByIdFromSearchApi(blogId);
  if (blog) return mapBlogItemToDetailContent(blog, [blog]);

  try {
    const listing = await fetchBlogListing();
    const fromListing = (listing.blogs ?? []).find(
      (item) => item.blog_id === blogId,
    );
    if (fromListing) return mapBlogItemToDetailContent(fromListing, [fromListing]);
  } catch {
    // Fall through
  }

  return null;
}

/** My Stories view — load detail via WP POST /fetch-blog-details (auth required). */
export async function fetchStoryDetailFromManagementInBrowser(
  id: string,
): Promise<DetailPageContent | null> {
  const blogId = resolveBlogRouteId(id);
  if (!blogId) return null;

  const blog = await fetchBlogDetailsById(blogId);
  if (!blog) return null;

  return mapBlogItemToDetailContent(blog, [blog]);
}

// --- Cover image upload (Yuva presigned PUT) ---

type PresignedUploadResponse = {
  presigned_url: string;
  s3_file_name: string;
};

type PresignedUploadApiData = {
  s3_presigned_put_url: string;
  path?: string;
  s3_file_name: string;
};

type PresignedUploadApiEnvelope = {
  status_code?: number;
  message?: string;
  data?: PresignedUploadApiData;
  /** Legacy flat response */
  presigned_url?: string;
  s3_file_name?: string;
};

function parsePresignedUploadResponse(
  raw: PresignedUploadApiEnvelope,
  extension?: string,
): PresignedUploadResponse {
  const inner = raw.data;
  const presigned_url =
    inner?.s3_presigned_put_url ?? raw.presigned_url ?? undefined;
  const rawName = inner?.s3_file_name ?? raw.s3_file_name ?? undefined;

  if (!presigned_url || !rawName) {
    throw new Error('Invalid presigned URL response');
  }

  // Yuva sometimes returns `namepng` without a `.` — normalize before CDN URL build.
  const s3_file_name = resolvePresignedObjectFileName({
    s3FileName: rawName,
    path: inner?.path,
    presignedUrl: presigned_url,
    extension,
  });

  return { presigned_url, s3_file_name };
}

type YuvaUploadTarget = {
  folderName: string;
  pathPrefix: string;
};

function getFileExtension(file: File): string {
  const lastDot = file.name.lastIndexOf('.');
  if (lastDot > 0) {
    return file.name.slice(lastDot + 1).toLowerCase();
  }
  const subtype = file.type?.split('/')[1]?.split('+')[0];
  return subtype?.toLowerCase() ?? '';
}

function buildFileName(file: File): string {
  const lastDot = file.name.lastIndexOf('.');
  const base =
    (lastDot > 0 ? file.name.slice(0, lastDot) : file.name || 'file')
      .trim()
      .replace(/[^a-zA-Z0-9]/g, '') || 'file';
  return base;
}

export async function getPresignedUploadUrl(
  file: File,
  folderName: string,
): Promise<PresignedUploadResponse> {
  const token = readAuthToken();
  if (!token) {
    throw new Error(
      'Token is missing. Login so cookie `token` is set before uploading.',
    );
  }

  const extension = getFileExtension(file);
  const baseName = buildFileName(file);
  const body = new URLSearchParams();
  // Reels Yuva path often concatenates name+extension without inserting `.`.
  // Include the dotted extension in `file_name` (same approach as /api/reels-upload).
  if (folderName === 'reels' && extension) {
    body.append('file_name', `${baseName}.${extension}`);
    body.append('file_extension', extension);
  } else {
    body.append('file_name', baseName);
    body.append('file_extension', extension);
  }
  body.append('folder_name', folderName);

  const res = await fetch(
    'https://usergen-beta.mybharats.in/api/get_file_presigned_url',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        'X-Requested-With': 'XMLHttpRequest',
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body,
    },
  );

  if (!res.ok) {
    throw new Error(`Failed to get upload URL (${res.status})`);
  }

  const raw = (await res.json()) as PresignedUploadApiEnvelope;
  return parsePresignedUploadResponse(raw, extension);
}

async function uploadImageToS3(
  file: File,
  target: YuvaUploadTarget,
): Promise<string> {
  const toUpload = await compressImageForUpload(file);
  const presignedRes = await getPresignedUploadUrl(
    toUpload,
    target.folderName,
  );

  const putHeaders = {
    'Content-Type': toUpload.type || 'application/octet-stream',
  };
  let putRes = await fetch(presignedRes.presigned_url, {
    method: 'PUT',
    body: toUpload,
    headers: putHeaders,
  });

  if (!putRes.ok) {
    await new Promise((r) => setTimeout(r, 400));
    putRes = await fetch(presignedRes.presigned_url, {
      method: 'PUT',
      body: toUpload,
      headers: putHeaders,
    });
  }

  if (!putRes.ok) {
    throw new Error(`S3 upload failed: ${putRes.status}`);
  }

  const prefix = target.pathPrefix.replace(/\/$/, '');
  return `${prefix}/${presignedRes.s3_file_name}`;
}

export async function uploadBlogImageToS3(file: File): Promise<string> {
  return uploadImageToS3(file, {
    folderName: BLOG_IMAGES_FOLDER,
    pathPrefix: '/blogs/blog_images',
  });
}

export async function uploadArticleImageToS3(file: File): Promise<string> {
  return uploadImageToS3(file, {
    folderName: ARTICLE_IMAGES_FOLDER,
    pathPrefix: '/articles',
  });
}
