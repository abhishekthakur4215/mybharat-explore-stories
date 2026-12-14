/**
 * Client for the Success Stories Reels API (`mybharat_success_stories_fastify_APIs`,
 * served under `/api/stories/v1`).
 * Every route is POST + JSON. Auth = portal JWT (cookie `token`) + `x-tenant-id`;
 * the backend only allows users in its admin allowlist (NEXT_PUBLIC_ADMIN_USER_IDS).
 * Media is uploaded to S3 first (Yuva presigned PUT); only object URLs are sent to the API.
 */
import { appBasePath, COMMON_CDN_BASE_URL } from '@/constants/constants';
import { resolveReelsApiBaseUrl, TENANT_ID } from '@/lib/env';
import { authHeadersFromToken, readAuthToken } from '@/lib/auth-token';
import { fetchWithTimeout } from '@/lib/fetch-with-timeout';
import { getPresignedUploadUrl } from '@/lib/api/blogs';
import { compressImageForUpload } from '@/utils/compressImageForUpload';
import { compressReelImage } from '@/utils/compressReelImage';
import {
  EMPTY_MODERATION_KPI,
  EMPTY_MODERATION_KPI_WEEK,
  normalizeModerationKpiEnvelope,
} from '@/lib/moderation/kpi-normalize';
import type { ModerationKpiCounts } from '@/types/moderation';

const REQUEST_TIMEOUT_MS = 30_000;

export type ReelStatus =
  | 'DRAFT'
  | 'PENDING'
  | 'PUBLISHED'
  | 'UNPUBLISHED'
  | 'REJECTED';
export type ReelVideoSource = 'UPLOAD' | 'URL';

/** Body of POST /post-reel (snake_case, as the backend expects). */
export type PostReelPayload = {
  title: string;
  /** Short description (card + detail intro). May also be short\\n\\nlong packed. */
  description?: string;
  /** Optional long "About This Reel" body when the API supports it. */
  long_description?: string;
  /** Blog category name (CDN categories-tags.json), same as the blog form. */
  category_name?: string;
  /** Blog tag names for that category. */
  tags?: string[];
  thumbnail_url?: string;
  video_source?: ReelVideoSource;
  video_url?: string;
  creator_name?: string;
  creator_type?: string;
  creator_location?: string;
  creator_image_url?: string;
  state_code?: string;
  district_code?: string;
  publish_at?: string;
  status?: ReelStatus;
};

export type ReelsApiError = Error & {
  status: number;
  /** Raw backend `message` (shown to the user). */
  apiMessage: string;
};

type Envelope<T> = {
  status_code?: number;
  data?: T;
  message?: string;
};

export function isReelsApiConfigured(): boolean {
  return Boolean(resolveReelsApiBaseUrl());
}

function toReelsApiError(message: string, status: number): ReelsApiError {
  return Object.assign(new Error(message), { status, apiMessage: message });
}

async function reelsPost<T>(
  path: string,
  body: unknown,
  options?: { authOptional?: boolean },
): Promise<Envelope<T>> {
  const base = resolveReelsApiBaseUrl();
  if (!base) {
    throw toReelsApiError('NEXT_PUBLIC_STORIES_API_BASE_URL is not configured', 0);
  }
  const token = readAuthToken();
  if (!token && !options?.authOptional) {
    throw toReelsApiError('Please log in again (token is missing).', 401);
  }
  const res = await fetchWithTimeout(`${base}${path}`, {
    method: 'POST',
    timeoutMs: REQUEST_TIMEOUT_MS,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'x-tenant-id': TENANT_ID,
      ...(token ? authHeadersFromToken(token) : {}),
    },
    body: JSON.stringify(body ?? {}),
  });
  let json: Envelope<T> | null = null;
  try {
    json = (await res.json()) as Envelope<T>;
  } catch {
    json = null;
  }
  if (!res.ok) {
    throw toReelsApiError(
      json?.message?.trim() || `Request failed (${res.status})`,
      res.status,
    );
  }
  return json ?? {};
}

export type CreateReelResult = {
  message: string;
  /** New reel id from `data.id`; empty when the backend does not return it. */
  id: string;
};

/**
 * POST /post-reel and return the new reel id, so later saves of the same form can go
 * through /update-reel instead of inserting another row.
 */
export async function createReel(
  payload: PostReelPayload,
): Promise<CreateReelResult> {
  const json = await reelsPost<unknown>('/post-reel', payload);
  const data = asRecord(json.data);
  const rawId = data?.id ?? data?.reel_id;
  return {
    message: json.message?.trim() || 'Reel saved.',
    id: rawId == null ? '' : String(rawId).trim(),
  };
}

/** POST /post-reel: Save as Draft (DRAFT) or submit for review (PENDING). */
export async function postReel(payload: PostReelPayload): Promise<string> {
  return (await createReel(payload)).message;
}

/** One row from POST /fetch-reels (snake_case, mirrors vms_reels). */
export type ReelListItem = {
  id: string;
  title?: string;
  description?: string | null;
  long_description?: string | null;
  thumbnail_url?: string | null;
  video_url?: string | null;
  video_source?: ReelVideoSource | string | null;
  status?: string | null;
  category_name?: string | null;
  /** Some list payloads use `category` (string or `{ name }`) instead of `category_name`. */
  category?: string | { name?: string | null; category_name?: string | null } | null;
  /** Some payloads return category labels as a list (may be empty). */
  categories?: Array<string | { name?: string | null; category_name?: string | null }> | null;
  tag_name?: string | null;
  tags?: Array<string | { name?: string }> | null;
  creator_name?: string | null;
  creator_type?: string | null;
  creator_location?: string | null;
  creator_image_url?: string | null;
  creator_profile_image_url?: string | null;
  state_code?: string | null;
  district_code?: string | null;
  view_count?: number | string | null;
  like_count?: number | string | null;
  created_at?: string | null;
  published_at?: string | null;
  posted_at?: string | null;
  publish_at?: string | null;
  created_by?: string | null;
  [key: string]: unknown;
};

export type FetchReelsPage = {
  items: ReelListItem[];
  total: number;
  page: number;
  offset: number;
};

export type FetchReelsOptions = {
  page?: number;
  /** Page size (API field name is `offset`). */
  offset?: number;
  /** Server-side status filter (`statuses`); omitted when empty. */
  statuses?: readonly ReelStatus[];
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function toPositiveInt(value: unknown, fallback: number): number {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) && n >= 0 ? Math.trunc(n) : fallback;
}

/** Normalize one API row — accept `id` or `reel_id` as string/number. */
function normalizeReelItem(item: unknown): ReelListItem | null {
  const record = asRecord(item);
  if (!record) return null;
  const rawId = record.id ?? record.reel_id;
  if (rawId == null || rawId === '') return null;
  const id = String(rawId).trim();
  if (!id) return null;
  return { ...record, id };
}

function extractReelItems(data: unknown): ReelListItem[] {
  const fromArray = (value: unknown): ReelListItem[] => {
    if (!Array.isArray(value)) return [];
    return value
      .map(normalizeReelItem)
      .filter((item): item is ReelListItem => item != null);
  };

  if (Array.isArray(data)) return fromArray(data);

  const record = asRecord(data);
  if (!record) return [];
  for (const key of ['reels', 'items', 'rows', 'list', 'data']) {
    const items = fromArray(record[key]);
    if (items.length > 0 || Array.isArray(record[key])) return items;
  }
  return [];
}

function extractTotal(data: unknown, itemsLength: number): number {
  const record = asRecord(data);
  if (!record) return itemsLength;
  for (const key of ['total', 'total_count', 'count', 'totalCount']) {
    if (record[key] != null) return toPositiveInt(record[key], itemsLength);
  }
  const pagination = asRecord(record.pagination);
  if (pagination?.total != null) {
    return toPositiveInt(pagination.total, itemsLength);
  }
  return itemsLength;
}

/**
 * POST /fetch-reels — paginated admin list (My Stories table).
 * Body uses `offset` as page size (backend naming); `statuses` filters server-side.
 */
export async function fetchReels(
  options?: FetchReelsOptions,
): Promise<FetchReelsPage> {
  return fetchReelsFrom('/fetch-reels', options);
}

/**
 * POST /fetch-reels-moderation — every user's reels (moderator/admin only).
 * Same body and response as `/fetch-reels`, which returns only the caller's own reels.
 */
export async function fetchReelsForModeration(
  options?: FetchReelsOptions,
): Promise<FetchReelsPage> {
  return fetchReelsFrom('/fetch-reels-moderation', options);
}

async function fetchReelsFrom(
  path: '/fetch-reels' | '/fetch-reels-moderation',
  options?: FetchReelsOptions,
): Promise<FetchReelsPage> {
  const page = Math.max(1, options?.page ?? 1);
  const offset = Math.max(1, options?.offset ?? 10);
  const statuses = [...new Set(options?.statuses ?? [])];
  const json = await reelsPost<unknown>(path, {
    page,
    offset,
    ...(statuses.length ? { statuses } : {}),
  });
  const items = extractReelItems(json.data ?? json);
  const total = extractTotal(json.data ?? json, items.length);
  return { items, total, page, offset };
}

/** One option from POST /fetch-reel-categories. */
export type ReelCategory = {
  id: number;
  name: string;
  slug?: string;
};

function extractReelCategories(data: unknown): ReelCategory[] {
  const record = asRecord(data);
  const raw = Array.isArray(data)
    ? data
    : Array.isArray(record?.categories)
      ? record.categories
      : Array.isArray(record?.items)
        ? record.items
        : Array.isArray(record?.rows)
          ? record.rows
          : [];
  return raw
    .map((item) => {
      const row = asRecord(item);
      if (!row) return null;
      const id = Number(row.id);
      const name = typeof row.name === 'string' ? row.name.trim() : '';
      if (!Number.isInteger(id) || !name) return null;
      return {
        id,
        name,
        ...(typeof row.slug === 'string' ? { slug: row.slug } : {}),
      } satisfies ReelCategory;
    })
    .filter((item): item is ReelCategory => item != null);
}

/** POST /fetch-reel-categories — category options for Upload Reel. */
export async function fetchReelCategories(): Promise<ReelCategory[]> {
  const json = await reelsPost<unknown>('/fetch-reel-categories', {});
  return extractReelCategories(json.data ?? json);
}

/**
 * POST /fetch-reel — single reel by id (edit / detail).
 * Not used for My Stories list (that is /fetch-reels).
 */
export async function fetchReel(id: string): Promise<ReelListItem | null> {
  const trimmed = id.trim();
  if (!trimmed) return null;
  const json = await reelsPost<unknown>('/fetch-reel', { id: trimmed });
  const data = json.data ?? json;
  const direct = normalizeReelItem(data);
  if (direct) return direct;
  const record = asRecord(data);
  if (!record) return null;
  return (
    normalizeReelItem(record.reel) ??
    normalizeReelItem(record.item) ??
    normalizeReelItem(record.data) ??
    null
  );
}

/** Body of POST /update-reel. */
export type UpdateReelPayload = Partial<Omit<PostReelPayload, 'title'>> & {
  id: string;
  title?: string;
};

/** POST /update-reel — patch an existing reel. */
export async function updateReel(payload: UpdateReelPayload): Promise<string> {
  const id = payload.id?.trim();
  if (!id) {
    throw toReelsApiError('Reel id is required to update.', 0);
  }
  const json = await reelsPost<unknown>('/update-reel', {
    ...payload,
    id,
  });
  return json.message?.trim() || 'Reel updated.';
}

/**
 * POST /fetch-reel-kpi — moderation dashboard counts for reels
 * (`{ pending, approved, rejected, this_week }`, same shape as blog/article KPI).
 */
export async function fetchReelKpi(): Promise<ModerationKpiCounts> {
  if (!isReelsApiConfigured()) {
    return {
      ...EMPTY_MODERATION_KPI,
      this_week: { ...EMPTY_MODERATION_KPI_WEEK },
    };
  }
  const json = await reelsPost<unknown>('/fetch-reel-kpi', {});
  return normalizeModerationKpiEnvelope(json);
}

/** Normalized engagement for one reel (`fetch-reel-engagement`, like/unlike, record-view). */
export type ReelEngagement = {
  reel_id: string;
  view_count?: number;
  like_count?: number;
  liked_by_me?: boolean;
};

function readCount(value: unknown): number | undefined {
  if (value == null || value === '') return undefined;
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? Math.max(0, Math.trunc(n)) : undefined;
}

function normalizeReelEngagement(json: Envelope<unknown>, reelId: string): ReelEngagement {
  const data = asRecord(json.data) ?? asRecord(json) ?? {};
  const nested =
    asRecord(data.engagement) ?? asRecord(data.reel) ?? asRecord(data.data);
  const record = nested ? { ...data, ...nested } : data;
  const result: ReelEngagement = {
    reel_id:
      record.reel_id != null && String(record.reel_id).trim()
        ? String(record.reel_id).trim()
        : reelId,
  };
  const views = readCount(record.view_count ?? record.views);
  const likes = readCount(record.like_count ?? record.likes);
  if (views !== undefined) result.view_count = views;
  if (likes !== undefined) result.like_count = likes;
  const liked = record.liked_by_me ?? record.is_liked ?? record.liked;
  if (typeof liked === 'boolean') result.liked_by_me = liked;
  else if (liked === 1 || liked === '1' || liked === 'true') result.liked_by_me = true;
  else if (liked === 0 || liked === '0' || liked === 'false') result.liked_by_me = false;
  return result;
}

function requireReelId(reelId: string): string {
  const id = String(reelId ?? '').split('?')[0]?.split('#')[0]?.trim() ?? '';
  if (!id) throw toReelsApiError('Reel id is required.', 400);
  return id;
}

/** POST /record-reel-view — count one view (token optional). */
export async function recordReelView(reelId: string): Promise<ReelEngagement> {
  const id = requireReelId(reelId);
  const json = await reelsPost<unknown>(
    '/record-reel-view',
    { reel_id: id },
    { authOptional: true },
  );
  return normalizeReelEngagement(json, id);
}

/** POST /like-reel — requires a signed-in user. */
export async function likeReel(reelId: string): Promise<ReelEngagement> {
  const id = requireReelId(reelId);
  const json = await reelsPost<unknown>('/like-reel', { reel_id: id });
  return { liked_by_me: true, ...normalizeReelEngagement(json, id) };
}

/** POST /unlike-reel — requires a signed-in user. */
export async function unlikeReel(reelId: string): Promise<ReelEngagement> {
  const id = requireReelId(reelId);
  const json = await reelsPost<unknown>('/unlike-reel', { reel_id: id });
  return { liked_by_me: false, ...normalizeReelEngagement(json, id) };
}

/** POST /fetch-reel-engagement — view/like counts + liked_by_me (token optional). */
export async function fetchReelEngagement(reelId: string): Promise<ReelEngagement> {
  const id = requireReelId(reelId);
  const json = await reelsPost<unknown>(
    '/fetch-reel-engagement',
    { reel_id: id },
    { authOptional: true },
  );
  return normalizeReelEngagement(json, id);
}

/** "MY Bharat Volunteer" -> "MY_BHARAT_VOLUNTEER" (backend dropdown code). */
export function toCreatorTypeCode(label: string): string | undefined {
  const code = label
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return /^[A-Z][A-Z0-9_]*$/.test(code) ? code : undefined;
}

/** `YYYY-MM-DD` (date input) -> ISO date-time at 00:00 IST, as the backend requires an offset. */
export function toPublishAt(date: string): string | undefined {
  return /^\d{4}-\d{2}-\d{2}$/.test(date.trim())
    ? `${date.trim()}T00:00:00+05:30`
    : undefined;
}

/** S3 folders for reel uploads. */
export const REEL_IMAGES_FOLDER = 'reels/reel_images';
export const REEL_VIDEOS_FOLDER = 'reels/reel_videos';

export type ReelUploadFolder =
  | typeof REEL_IMAGES_FOLDER
  | typeof REEL_VIDEOS_FOLDER;

async function uploadReelMediaViaDevProxy(
  file: File,
  folder: ReelUploadFolder,
): Promise<string> {
  const token = readAuthToken();
  if (!token) {
    throw toReelsApiError('Please log in again (token is missing).', 401);
  }
  const form = new FormData();
  form.append('file', file);
  form.append('folder', folder);
  const res = await fetch(`${appBasePath}/api/reels-upload/`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  const json = (await res.json().catch(() => null)) as {
    url?: string;
    message?: string;
  } | null;
  if (!res.ok || !json?.url) {
    throw toReelsApiError(
      json?.message?.trim() || `Upload failed (${res.status})`,
      res.status,
    );
  }
  return json.url;
}

/**
 * Uploads a thumbnail / creator image / video to S3 and returns its plain https object URL
 * (no query string; the backend rejects presigned URLs).
 */
/**
 * Image compression logic used for reel images.
 * "blog" = compressImageForUpload (WebP/JPEG/PNG, 0.92, max edge 1920).
 * "megaevents" = compressReelImage (fit 1920x1080, JPEG 0.7).
 * Both are kept so the two can be compared.
 */
export type ReelImageCompression = 'blog' | 'megaevents';

export type ReelImageCompressionInfo = {
  logic: ReelImageCompression;
  originalBytes: number;
  compressedBytes: number;
  originalName: string;
  fileName: string;
  originalType: string;
  compressedType: string;
};

export type UploadReelMediaOptions = {
  imageCompression?: ReelImageCompression;
  onImageCompressed?: (info: ReelImageCompressionInfo) => void;
};

export async function uploadReelMedia(
  originalFile: File,
  folder: ReelUploadFolder,
  options: UploadReelMediaOptions = {},
): Promise<string> {
  // Images (thumbnail, creator image) are compressed; videos are sent as is.
  const logic = options.imageCompression ?? 'blog';
  let file = originalFile;
  if (folder === REEL_IMAGES_FOLDER) {
    file =
      logic === 'megaevents'
        ? await compressReelImage(originalFile)
        : await compressImageForUpload(originalFile);
    options.onImageCompressed?.({
      logic,
      originalBytes: originalFile.size,
      compressedBytes: file.size,
      originalName: originalFile.name,
      fileName: file.name,
      originalType: originalFile.type || 'unknown',
      compressedType: file.type || 'unknown',
    });
  }
  // Local dev: the browser cannot reach the beta presign / S3 endpoints (CORS), so the
  // Next server does the upload (src/app/api/reels-upload). Deployed builds go direct.
  if (process.env.NODE_ENV === 'development') {
    return uploadReelMediaViaDevProxy(file, folder);
  }
  if (!COMMON_CDN_BASE_URL) {
    throw toReelsApiError('NEXT_PUBLIC_CDN_BASE_URL is not configured', 0);
  }
  const presigned = await getPresignedUploadUrl(file, folder);
  const headers = { 'Content-Type': file.type || 'application/octet-stream' };
  let putRes = await fetch(presigned.presigned_url, {
    method: 'PUT',
    body: file,
    headers,
  });
  if (!putRes.ok) {
    await new Promise((resolve) => setTimeout(resolve, 400));
    putRes = await fetch(presigned.presigned_url, {
      method: 'PUT',
      body: file,
      headers,
    });
  }
  if (!putRes.ok) {
    throw toReelsApiError(`S3 upload failed (${putRes.status})`, putRes.status);
  }
  return `${COMMON_CDN_BASE_URL}/${folder}/${presigned.s3_file_name}`;
}
