import { COMMON_CDN_BASE_URL, withAppBasePath } from '@/constants/constants';
import { resolveYuvaBaseUrl } from '@/lib/env';
import { getCdnAssetUrl } from '@/utils/cdn';
import type {
  PodcastApiItem,
  PodcastListingResponse,
  PodcastListPage,
} from '@/types/podcast';

/** WordPress podcast plugin host — env only, no hardcoded fallback. */
export function resolvePodcastApiBase(): string {
  const base = process.env.NEXT_PUBLIC_PODCAST_API_BASE_URL?.trim();
  if (!base) {
    throw new Error('NEXT_PUBLIC_PODCAST_API_BASE_URL is not configured');
  }
  return base.replace(/\/$/, '');
}

export function isPodcastApiConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_PODCAST_API_BASE_URL?.trim());
}

export const PODCAST_CDN_BASE = COMMON_CDN_BASE_URL;

export const PODCAST_SECTION_LIMIT = Number(
  process.env.PODCAST_SECTION_LIMIT ?? 6,
);

/** Max admin-ajax pages when loading the full public podcast catalog. */
export const PODCAST_LIST_MAX_PAGES = Number(
  process.env.PODCAST_LIST_MAX_PAGES ?? 50,
);

/** Default cover when upload-podcast form has no thumbnail — CDN host from env. */
export const PODCAST_FALLBACK_IMAGE = getCdnAssetUrl('journeys/podcast-1.jpg');

export const PODCAST_DESCRIPTION_MAX_LENGTH = 160;

export const PODCAST_DETAIL_PATH_PATTERN =
  process.env.NEXT_PUBLIC_PODCAST_DETAIL_PATH_PATTERN?.trim() ||
  '/podcasts/{id}';

/** REST + AJAX paths from myb-podcast-manager plugin (see podcast-module-api-curls.md). */
export const PODCAST_REST = {
  createPodcast: '/wp-json/mybpm/v1/create-podcast',
  updatePodcast: '/wp-json/mybpm/v1/update-podcast',
  getPodcast: '/wp-json/mybpm/v1/get-podcast',
  getPodcastAdmin: '/wp-json/mybpm/v1/get-detail-admin',
  listPodcasts: '/wp-json/mybpm/v1/list-podcasts',
  changePodcastStatus: '/wp-json/mybpm/v1/change-podcast-status',
  statusCounts: '/wp-json/mybpm/v1/podcast-status-counts',
  deletePost: '/wp-json/mybpm/v1/delete-post',
  getImagePresignedUrl: '/wp-json/mybpm/v1/get-image-presigned-url',
  getPodcastSeo: '/wp-json/mybpm/v1/get-podcast-detail-seo',
  loadMoreAjax: '/wp-admin/admin-ajax.php',
} as const;

export const PODCAST_AJAX_ACTIONS = {
  loadMore: 'mybpm_load_more_podcast',
  loadComments: 'mybpm_load_comments',
  submitComment: 'mybpm_submit_comment',
  incrementViews: 'mybpm_increment_views',
} as const;

/** Same-origin route that forwards podcast AJAX actions (see `app/api/podcast-ajax`). */
export const PODCAST_AJAX_PROXY_PATH = '/api/podcast-ajax/';

/** Same-origin My Stories list — POST `{ page, limit }` → WP GET list-podcasts. */
export const PODCAST_LIST_PROXY_PATH = '/api/podcast-list/';

/** Browser POST target for My Stories podcast list (article/my-articles payload shape). */
export function resolvePodcastManagementListUrl(): string {
  return withAppBasePath(PODCAST_LIST_PROXY_PATH);
}

/** Same-origin proxy for Yuva `/pages/podcasts/{slug}` HTML (guest/interviewer). */
export const PODCAST_PAGES_PROXY_PATH = '/api/podcast-pages';

/**
 * `admin-ajax.php` ships no `Access-Control-Allow-Origin`, so browsers must go
 * through the same-origin proxy route. Server code calls WordPress directly.
 */
export function resolvePodcastAjaxUrl(): string {
  if (typeof window === 'undefined') {
    return `${resolvePodcastApiBase()}${PODCAST_REST.loadMoreAjax}`;
  }
  return withAppBasePath(PODCAST_AJAX_PROXY_PATH);
}

/** Browser uses same-origin proxy; server fetches Yuva/WP pages hosts directly. */
export function resolvePodcastPagesHtmlUrl(slug: string): string {
  const encoded = encodeURIComponent(slug);
  // Trailing slash avoids Next basePath 308 redirects in the browser.
  return withAppBasePath(`${PODCAST_PAGES_PROXY_PATH}/${encoded}/`);
}

/**
 * Align with article/blog UI codes: 0 unpublished, 1 published, 2 rejected, 3 pending, 4 draft.
 * WordPress `change-podcast-status` still only accepts string aliases (see toPodcastApiStatusWire).
 * Sending integer `4` returns HTTP 400 `{ "error": "Invalid status" }` on wp-beta.
 */
export const PODCAST_MODERATION_STATUS = {
  unpublished: 0,
  published: 1,
  rejected: 2,
  pending: 3,
  draft: 4,
} as const;

export type PodcastModerationStatusCode =
  (typeof PODCAST_MODERATION_STATUS)[keyof typeof PODCAST_MODERATION_STATUS];

/** WordPress change-podcast-status / list-podcasts wire values. */
export type PodcastApiStatusWire =
  | 'active'
  | 'inactive'
  | 'draft'
  | 'rejected';

/**
 * UI integer → WP string status for list filters.
 * Required: wp-beta rejects bare integers with "Invalid status".
 * List may send `rejected`; `change-podcast-status` must not (see toPodcastChangeStatusWire).
 */
export function toPodcastApiStatusWire(
  status: PodcastModerationStatusCode,
): PodcastApiStatusWire {
  switch (status) {
    case PODCAST_MODERATION_STATUS.published:
      return 'active';
    case PODCAST_MODERATION_STATUS.pending:
      return 'inactive';
    case PODCAST_MODERATION_STATUS.rejected:
      return 'rejected';
    case PODCAST_MODERATION_STATUS.draft:
    case PODCAST_MODERATION_STATUS.unpublished:
    default:
      return 'draft';
  }
}

/** `POST change-podcast-status` only accepts these three aliases (curl §7). */
export type PodcastChangeStatusWire = 'active' | 'inactive' | 'draft';

/**
 * Wire value for `POST /change-podcast-status` only.
 * WP accepts `active` | `inactive` | `draft`. UI reject (2) maps to `draft`
 * so the episode leaves pending without publishing.
 */
export function toPodcastChangeStatusWire(
  status: PodcastModerationStatusCode,
): PodcastChangeStatusWire {
  if (status === PODCAST_MODERATION_STATUS.published) return 'active';
  if (status === PODCAST_MODERATION_STATUS.pending) return 'inactive';
  return 'draft';
}

export function isPodcastChangeStatusFailed(payload: unknown): boolean {
  if (!payload || typeof payload !== 'object') return false;
  const record = payload as Record<string, unknown>;
  if (record.success === false) return true;
  const detail = [record.error, record.message]
    .map((value) => String(value ?? '').toLowerCase())
    .join(' ');
  return detail.includes('invalid status');
}

/** Normalize API/list status (integer or WP string alias) to a moderation code. */
export function normalizePodcastStatusCode(
  status: string | number | null | undefined,
): PodcastModerationStatusCode | null {
  if (typeof status === 'number' && Number.isFinite(status)) {
    const code = Math.trunc(status);
    if (
      code === PODCAST_MODERATION_STATUS.unpublished ||
      code === PODCAST_MODERATION_STATUS.published ||
      code === PODCAST_MODERATION_STATUS.rejected ||
      code === PODCAST_MODERATION_STATUS.pending ||
      code === PODCAST_MODERATION_STATUS.draft
    ) {
      return code;
    }
    return null;
  }

  const normalized = String(status ?? '').trim().toLowerCase();
  if (normalized === '4' || normalized === 'draft') {
    return PODCAST_MODERATION_STATUS.draft;
  }
  if (
    normalized === '3' ||
    normalized === 'inactive' ||
    normalized === 'pending'
  ) {
    return PODCAST_MODERATION_STATUS.pending;
  }
  if (
    normalized === '2' ||
    normalized === 'rejected' ||
    normalized === 'disapproved'
  ) {
    return PODCAST_MODERATION_STATUS.rejected;
  }
  if (
    normalized === '1' ||
    normalized === 'active' ||
    normalized === 'published' ||
    normalized === 'publish'
  ) {
    return PODCAST_MODERATION_STATUS.published;
  }
  if (normalized === '0' || normalized === 'unpublished') {
    return PODCAST_MODERATION_STATUS.unpublished;
  }
  return null;
}

export const PODCAST_MODERATION_PAGE_SIZE = Number(
  process.env.NEXT_PUBLIC_PODCAST_MODERATION_PAGE_SIZE ?? 100,
);

export function getPodcastCdnHostname(): string {
  try {
    return new URL(PODCAST_CDN_BASE).hostname;
  } catch {
    return new URL(COMMON_CDN_BASE_URL).hostname;
  }
}

export function getPodcastApiHostname(): string | null {
  if (!isPodcastApiConfigured()) return null;
  try {
    return new URL(resolvePodcastApiBase()).hostname;
  } catch {
    return null;
  }
}

function preferYouTubeMaxResThumbnail(url: string): string {
  return url.replace(
    /((?:img\.youtube\.com|i\.ytimg\.com)\/vi\/[^/]+)\/(?:default|mqdefault|hqdefault|sddefault)(\.jpg)/i,
    '$1/maxresdefault$2',
  );
}

export function buildPodcastMediaUrl(
  path: string,
  fallback = PODCAST_FALLBACK_IMAGE,
): string {
  if (!path) return fallback;
  if (path.startsWith('http://') || path.startsWith('https://')) {
    return preferYouTubeMaxResThumbnail(path);
  }

  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${PODCAST_CDN_BASE}${normalized}`;
}

export function buildPodcastDetailHref(id: string): string {
  const pattern = PODCAST_DETAIL_PATH_PATTERN.replace(
    /^\/success-stories(?=\/)/,
    '',
  );
  return pattern.replace('{id}', encodeURIComponent(id));
}

export function buildPodcastRestUrl(
  path: string,
  query?: Record<string, string | number | undefined>,
): string {
  const base = resolvePodcastApiBase();
  const url = new URL(`${base}${path}`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === '') continue;
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

/**
 * list-podcasts returns `id` as the encoded id (no `encoded_id` / slug).
 * Normalize so admin mappers and identity keys stay consistent.
 */
export function normalizePodcastListItem(item: PodcastApiItem): PodcastApiItem {
  const encoded =
    String(item.encoded_id ?? '').trim() ||
    String(item.podcast_key ?? '').trim() ||
    String(item.id ?? '').trim();
  if (!encoded) return item;
  if (String(item.encoded_id ?? '').trim()) return item;
  return { ...item, encoded_id: encoded };
}

export function unwrapPodcastList(payload: unknown): PodcastApiItem[] {
  if (!payload) return [];

  let items: PodcastApiItem[] = [];
  if (Array.isArray(payload)) {
    items = payload as PodcastApiItem[];
  } else {
    const root = payload as PodcastListingResponse;
    if (Array.isArray(root.podcasts)) items = root.podcasts;
    else if (Array.isArray(root.items)) items = root.items;
    else if (Array.isArray(root.results)) items = root.results;
    else if (Array.isArray(root.data)) items = root.data;
    else if (root.data && typeof root.data === 'object' && !Array.isArray(root.data)) {
      const nested = root.data;
      if (Array.isArray(nested.podcasts)) items = nested.podcasts;
      else if (Array.isArray(nested.items)) items = nested.items;
    }
  }

  return items.map(normalizePodcastListItem);
}

/** Parse list-podcasts payload with pagination meta (My Stories). */
export function unwrapPodcastListResponse(
  payload: unknown,
  fallback: { page: number; limit: number },
): PodcastListPage {
  const items = unwrapPodcastList(payload);
  if (!payload || typeof payload !== 'object') {
    const total = items.length;
    return {
      items,
      total,
      page: fallback.page,
      limit: fallback.limit,
      totalPages: Math.max(1, Math.ceil(total / fallback.limit) || 1),
    };
  }

  const root = payload as PodcastListingResponse;
  const meta = root.meta;
  const total = Number(root.total ?? meta?.total ?? items.length);
  const page = Number(meta?.page ?? root.page ?? fallback.page);
  const limit = Number(meta?.limit ?? root.limit ?? fallback.limit);
  const totalPages = Number(
    meta?.totalPages ?? Math.max(1, Math.ceil(total / limit) || 1),
  );

  return { items, total, page, limit, totalPages };
}

export function unwrapPodcastPayload(payload: unknown): PodcastApiItem | null {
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
    if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
      continue;
    }
    const item = candidate as PodcastApiItem;
    if (item.slug || item.title || item.post_title || item.encoded_id) {
      return item;
    }
  }

  return null;
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&hellip;/gi, '…')
    .replace(/&#8230;/g, '…')
    .replace(/&#038;/g, '&')
    .replace(/&#(\d+);/g, (_, code: string) =>
      String.fromCharCode(Number(code)),
    );
}

/**
 * Listing cards often prefix categories as `A | B | C Sentence…`.
 * Keep multi-word tags like "Youth & Opportunities" intact.
 */
export function extractTagsFromDescription(raw: string): {
  tags: string[];
  description: string;
} {
  const text = decodeHtmlEntities(raw).replace(/\s+/g, ' ').trim();
  if (!text || !text.includes('|')) return { tags: [], description: text };

  const sentenceMatch = text.match(
    /^(.+?)\s+((?:This video|In this episode|Through real|A heartwarming|An inspiring|The video|Watch till)\b[\s\S]*)$/i,
  );
  if (!sentenceMatch) return { tags: [], description: text };

  const tags = sentenceMatch[1]
    .split('|')
    .map((part) => part.trim())
    .filter(Boolean);
  if (tags.length < 2) return { tags: [], description: text };

  return { tags, description: sentenceMatch[2].trim() };
}

/**
 * Hosts for public `/pages/podcasts/{slug}` HTML (guest/interviewer).
 * Only existing env bases — no new URL vars, no hostname rewriting:
 * 1. `NEXT_PUBLIC_YUVA_BASE_URL` (pages live on Yuva)
 * 2. `NEXT_PUBLIC_PODCAST_API_BASE_URL` (fallback if co-hosted on WP)
 */
export function resolvePodcastPagesBases(): string[] {
  const bases: string[] = [];
  const push = (value: string) => {
    const trimmed = value.replace(/\/$/, '').trim();
    if (trimmed && !bases.includes(trimmed)) bases.push(trimmed);
  };

  push(resolveYuvaBaseUrl());

  try {
    push(resolvePodcastApiBase());
  } catch {
    // podcast API may be unset in some unit tests
  }

  return bases;
}

/** First configured pages host from {@link resolvePodcastPagesBases}. */
export function resolvePodcastPagesBase(): string {
  const [first] = resolvePodcastPagesBases();
  if (first) return first;
  return resolvePodcastApiBase();
}

function stripTags(html: string): string {
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
}

/**
 * Parse WordPress public podcast detail HTML (`/pages/podcasts/{slug}`).
 * Used when `get-podcast-detail-seo` is unavailable on the API host.
 */
export function parsePodcastDetailHtml(
  html: string,
  slug: string,
): PodcastApiItem | null {
  if (!html || html.length < 200) return null;

  const titleMatch =
    html.match(
      /<h1[^>]*class="[^"]*episode-title[^"]*"[^>]*>\s*([\s\S]*?)\s*<\/h1>/i,
    ) ??
    html.match(/<h1[^>]*>\s*([\s\S]*?)\s*<\/h1>/i);
  const title = titleMatch ? stripTags(titleMatch[1]) : '';
  if (!title) return null;

  const episodeMatch = html.match(/>\s*EPISODE\s+(\d+)\s*</i);
  const viewsMatch = html.match(/([\d,]+)\s*Views?/i);

  const categoryBlock = html.match(
    /Episode Description[\s\S]{0,400}?<p>\s*<p>([^<]+)<\/p>/i,
  );
  let tags: string[] | undefined;
  if (categoryBlock?.[1]?.includes('|')) {
    tags = categoryBlock[1]
      .split('|')
      .map((part) => decodeHtmlEntities(part).trim())
      .filter(Boolean);
  }

  const descSection = html.match(
    /Episode Description[\s\S]*?(?:<!--\s*Interviewer|interview-box|<footer)/i,
  );
  let description = '';
  if (descSection) {
    const paragraphs = [...descSection[0].matchAll(/<p>([\s\S]*?)<\/p>/gi)]
      .map((match) => stripTags(match[1]))
      .filter((text) => text && !text.includes('|') && !/^episode description$/i.test(text));
    description = paragraphs.join('\n\n');
  }

  if (!description) {
    const metaDesc = html.match(
      /<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i,
    );
    description = metaDesc ? decodeHtmlEntities(metaDesc[1]) : '';
  }

  const guestBlock = html.match(
    /<h3[^>]*>\s*GUEST\s*<\/h3>([\s\S]*?)(?:<h3[^>]*>\s*INTERVIEWER\s*<\/h3>|$)/i,
  );
  const guests: NonNullable<PodcastApiItem['guests']> = [];
  if (guestBlock) {
    const thumbMatch = guestBlock[1].match(
      /<img[^>]+(?:class="[^"]*avatar[^"]*"[^>]+src=["']([^"']+)["']|src=["']([^"']+)["'][^>]+class="[^"]*avatar[^"]*")/i,
    );
    const thumb = thumbMatch?.[1] || thumbMatch?.[2];
    const strong = guestBlock[1].match(
      /<strong>([^<]+)<\/strong>\s*([^<]*)/i,
    );
    if (strong) {
      const name = decodeHtmlEntities(strong[1]).trim();
      const rest = stripTags(strong[2]).replace(/^,\s*/, '').trim();
      const commaIndex = rest.indexOf(',');
      if (commaIndex === -1) {
        guests.push({
          name,
          designation: rest || 'Guest',
          thumb: thumb || undefined,
        });
      } else {
        guests.push({
          name,
          designation: rest.slice(0, commaIndex).trim() || 'Guest',
          intro: rest.slice(commaIndex + 1).trim() || undefined,
          thumb: thumb || undefined,
        });
      }
    }
  }

  const interviewerBlock = html.match(
    /<h3[^>]*>\s*INTERVIEWER\s*<\/h3>([\s\S]*?)(?:<footer|<\/body|$)/i,
  );
  let interviewer_name: string | undefined;
  let interviewer_designation: string | undefined;
  let interviewer_thumb: string | undefined;
  if (interviewerBlock) {
    const thumbMatch = interviewerBlock[1].match(
      /<img[^>]+(?:class="[^"]*avatar[^"]*"[^>]+src=["']([^"']+)["']|src=["']([^"']+)["'][^>]+class="[^"]*avatar[^"]*")/i,
    );
    interviewer_thumb = thumbMatch?.[1] || thumbMatch?.[2] || undefined;
    const strong = interviewerBlock[1].match(
      /<strong>([^<]+)<\/strong>\s*([^<]*)/i,
    );
    if (strong) {
      interviewer_name = decodeHtmlEntities(strong[1]).trim();
      interviewer_designation = stripTags(strong[2]) || undefined;
    }
  }

  const youtubeMatch =
    html.match(/youtube\.com\/embed\/([\w-]{11})/i) ??
    html.match(/img\.youtube\.com\/vi\/([\w-]{11})/i) ??
    html.match(/data-vid=["']([\w-]{11})["']/i);

  const publishDateMatch =
    html.match(/<div class="publish-date"[^>]*>\s*([\s\S]*?)\s*<\/div>/i) ??
    html.match(/<strong>\s*Published:\s*<\/strong>\s*([^<]+)/i);
  const publish_date = publishDateMatch
    ? decodeHtmlEntities(
        publishDateMatch[1].replace(/<[^>]+>/g, '').trim(),
      )
    : undefined;

  return {
    slug,
    title,
    description: description || undefined,
    tags,
    episode: episodeMatch?.[1],
    views: viewsMatch?.[1]?.replace(/,/g, ''),
    publish_date,
    guests: guests.length ? guests : undefined,
    guest_toggle: guests.length ? 1 : undefined,
    interviewer_name,
    interviewer_designation,
    interviewer_thumb,
    // Legacy HTML always meant the interviewer block was visible.
    interviewer_toggle: interviewer_name ? 1 : undefined,
    thumbnail: youtubeMatch
      ? `https://img.youtube.com/vi/${youtubeMatch[1]}/maxresdefault.jpg`
      : undefined,
    video_type: youtubeMatch ? 'youtube' : undefined,
    video_link: youtubeMatch
      ? `https://www.youtube.com/watch?v=${youtubeMatch[1]}`
      : undefined,
  };
}

/** Parse public admin-ajax HTML cards from `mybpm_load_more_podcast`. */
export function parsePodcastAjaxHtml(html: string): PodcastApiItem[] {
  const items: PodcastApiItem[] = [];
  const seen = new Set<string>();
  const videoBySlug = new Map<string, { videoId: string; postId?: number }>();

  for (const match of html.matchAll(
    /data-vid="([^"]+)"\s+data-slug="([^"]+)"(?:\s+data-(?:post|podcast)-id="(\d+)")?/gi,
  )) {
    const postId = match[3] ? Number(match[3]) : undefined;
    videoBySlug.set(match[2], {
      videoId: match[1],
      postId: Number.isFinite(postId) ? postId : undefined,
    });
  }

  const cardChunks = html.split(/<h1 class="episode-title">/i).slice(1);
  for (const chunk of cardChunks) {
    const titleMatch = chunk.match(
      /<a[^>]*href="[^"]*\/podcasts\/([^"/]+)[^"]*"[^>]*>([\s\S]*?)<\/a>/i,
    );
    if (!titleMatch) continue;

    const slug = titleMatch[1].trim();
    const title = decodeHtmlEntities(
      titleMatch[2].replace(/<[^>]+>/g, '').trim(),
    );
    if (!slug || !title || seen.has(slug)) continue;
    seen.add(slug);

    const dateMatch = chunk.match(
      /<div class="publish-date"[^>]*>\s*([\s\S]*?)\s*<\/div>/i,
    );
    const descMatch = chunk.match(
      /<div class="publish_content"[^>]*>\s*([\s\S]*?)\s*(?:View More|<\/div>)/i,
    );
    const viewsMatch = chunk.match(
      /<div class="views"[^>]*>\s*([\d,]+)\s*Views?/i,
    );
    const episodeMatch = chunk.match(
      /(?:episode|ep)\s*[#:]?\s*(\d+)/i,
    );

    const youtubeMeta = videoBySlug.get(slug);
    const youtubeId = youtubeMeta?.videoId;
    const rawHtmlDescription = descMatch?.[1] ?? '';
    const categoryMarker =
      rawHtmlDescription.match(/<!--\s*ss-category:([\s\S]*?)-->/i)?.[1]?.trim() ||
      '';
    const rawDescription = descMatch
      ? decodeHtmlEntities(
          rawHtmlDescription
            .replace(/<!--[\s\S]*?-->/g, ' ')
            .replace(/<[^>]+>/g, ' ')
            .replace(/\s+/g, ' ')
            .trim(),
        )
      : '';
    const { tags, description } = extractTagsFromDescription(rawDescription);
    const categoryTags = tags.length
      ? tags
      : categoryMarker
        ? [decodeHtmlEntities(categoryMarker)]
        : undefined;

    items.push({
      slug,
      title,
      post_id: youtubeMeta?.postId,
      podcast_id: youtubeMeta?.postId,
      description: description || rawDescription || undefined,
      tags: categoryTags,
      categories: categoryMarker
        ? [decodeHtmlEntities(categoryMarker)]
        : undefined,
      episode: episodeMatch?.[1],
      thumbnail: youtubeId
        ? `https://img.youtube.com/vi/${youtubeId}/maxresdefault.jpg`
        : undefined,
      publish_date: dateMatch
        ? decodeHtmlEntities(dateMatch[1].replace(/<[^>]+>/g, '').trim())
        : undefined,
      views: viewsMatch?.[1]?.replace(/,/g, ''),
      video_type: youtubeId ? 'youtube' : undefined,
      video_link: youtubeId
        ? `https://www.youtube.com/watch?v=${youtubeId}`
        : undefined,
    });
  }

  return items;
}
