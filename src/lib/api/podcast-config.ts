import { COMMON_CDN_BASE_URL } from '@/constants/constants';
import type { PodcastApiItem, PodcastListingResponse } from '@/types/podcast';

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

export const PODCAST_FALLBACK_IMAGE = '/images/podcasts/podcast-1.jpg';

export const PODCAST_DESCRIPTION_MAX_LENGTH = 160;

export const PODCAST_DETAIL_PATH_PATTERN =
  process.env.NEXT_PUBLIC_PODCAST_DETAIL_PATH_PATTERN?.trim() ||
  '/podcasts/{id}';

/** REST + AJAX paths from myb-podcast-manager plugin (see podcast-module-api-curls.md). */
export const PODCAST_REST = {
  moduleAuth: '/wp-json/mybmoduleauth/v1/getauth',
  createPodcast: '/wp-json/mybpm/v1/create-podcast',
  getPodcast: '/wp-json/mybpm/v1/get-podcast',
  getPodcastAdmin: '/wp-json/mybpm/v1/get-detail-admin',
  listPodcasts: '/wp-json/mybpm/v1/list-podcasts',
  changePodcastStatus: '/wp-json/mybpm/v1/change-podcast-status',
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

export const PODCAST_MODERATION_STATUS = {
  active: 'active',
  inactive: 'inactive',
  draft: 'draft',
} as const;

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

export function unwrapPodcastList(payload: unknown): PodcastApiItem[] {
  if (!payload) return [];
  if (Array.isArray(payload)) return payload as PodcastApiItem[];

  const root = payload as PodcastListingResponse;
  if (Array.isArray(root.podcasts)) return root.podcasts;
  if (Array.isArray(root.items)) return root.items;
  if (Array.isArray(root.results)) return root.results;
  if (Array.isArray(root.data)) return root.data;

  if (root.data && typeof root.data === 'object' && !Array.isArray(root.data)) {
    const nested = root.data;
    if (Array.isArray(nested.podcasts)) return nested.podcasts;
    if (Array.isArray(nested.items)) return nested.items;
  }

  return [];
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
    .replace(/&#(\d+);/g, (_, code: string) =>
      String.fromCharCode(Number(code)),
    );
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

    const youtubeMeta = videoBySlug.get(slug);
    const youtubeId = youtubeMeta?.videoId;

    items.push({
      slug,
      title,
      post_id: youtubeMeta?.postId,
      podcast_id: youtubeMeta?.postId,
      description: descMatch
        ? decodeHtmlEntities(descMatch[1].replace(/<[^>]+>/g, '').trim())
        : undefined,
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
