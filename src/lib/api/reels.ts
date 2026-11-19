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

export const REELS_S3_FOLDER = 'reels';
const REQUEST_TIMEOUT_MS = 30_000;

export type ReelStatus = 'DRAFT' | 'PUBLISHED';
export type ReelVideoSource = 'UPLOAD' | 'URL';

/** Body of POST /post-reel (snake_case, as the backend expects). */
export type PostReelPayload = {
  title: string;
  description?: string;
  /** Category ids from POST /fetch-reel-categories (required to publish). */
  category_ids?: number[];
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

/** One option of POST /fetch-reel-categories. */
export type ReelCategory = {
  id: number;
  name: string;
  slug?: string;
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

async function reelsPost<T>(path: string, body: unknown): Promise<Envelope<T>> {
  const base = resolveReelsApiBaseUrl();
  if (!base) {
    throw toReelsApiError('NEXT_PUBLIC_REELS_API_BASE_URL is not configured', 0);
  }
  const token = readAuthToken();
  if (!token) {
    throw toReelsApiError('Please log in again (token is missing).', 401);
  }
  const res = await fetchWithTimeout(`${base}${path}`, {
    method: 'POST',
    timeoutMs: REQUEST_TIMEOUT_MS,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'x-tenant-id': TENANT_ID,
      ...authHeadersFromToken(token),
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

/** POST /post-reel: Save as Draft (status DRAFT) or Publish (status PUBLISHED). */
export async function postReel(payload: PostReelPayload): Promise<string> {
  const json = await reelsPost<unknown>('/post-reel', payload);
  return json.message?.trim() || 'Reel saved.';
}

/** POST /fetch-reel-categories: active category options for the Upload Reel form. */
export async function fetchReelCategories(): Promise<ReelCategory[]> {
  const json = await reelsPost<{ categories?: ReelCategory[] }>(
    '/fetch-reel-categories',
    {},
  );
  const categories = json.data?.categories;
  return Array.isArray(categories)
    ? categories.filter(
        (item) => Number.isInteger(item?.id) && typeof item?.name === 'string',
      )
    : [];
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

async function uploadReelMediaViaDevProxy(file: File): Promise<string> {
  const token = readAuthToken();
  if (!token) {
    throw toReelsApiError('Please log in again (token is missing).', 401);
  }
  const form = new FormData();
  form.append('file', file);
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
export async function uploadReelMedia(file: File): Promise<string> {
  // Local dev: the browser cannot reach the beta presign / S3 endpoints (CORS), so the
  // Next server does the upload (src/app/api/reels-upload). Deployed builds go direct.
  if (process.env.NODE_ENV === 'development') {
    return uploadReelMediaViaDevProxy(file);
  }
  if (!COMMON_CDN_BASE_URL) {
    throw toReelsApiError('NEXT_PUBLIC_CDN_BASE_URL is not configured', 0);
  }
  const presigned = await getPresignedUploadUrl(file, REELS_S3_FOLDER);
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
  return `${COMMON_CDN_BASE_URL}/${REELS_S3_FOLDER}/${presigned.s3_file_name}`;
}
