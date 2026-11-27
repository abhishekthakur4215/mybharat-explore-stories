/**
 * Presigned S3 upload URLs from the MY Bharat Voices API:
 *   POST {NEXT_PUBLIC_STORIES_API_BASE_URL}/voices/v1/get-myb-presigned-url
 *   body: { file_name: "Blog14", folder_name: "blogs/blog_images", file_extension: ".webp" }
 *
 * Used for every Success Stories upload (blog/article images, reel media).
 * Callers keep their existing folder names; this module never changes them.
 * Works in the browser and in Next route handlers (plain fetch, no cookies).
 */
import { resolveStoriesApiBaseUrl } from '@/lib/env';
import { resolvePresignedObjectFileName } from '@/lib/media/s3-file-name';

export const MYB_PRESIGNED_URL_PATH = '/voices/v1/get-myb-presigned-url';

export type MybPresignedUpload = {
  /** Short-lived S3 PUT URL. */
  presigned_url: string;
  /** Object file name inside `folder_name`, exactly as stored (may have no dot). */
  s3_file_name: string;
};

export type MybPresignRequestBody = {
  file_name: string;
  folder_name: string;
  /** With leading dot, e.g. `.webp`. */
  file_extension: string;
};

/** Full endpoint URL, or '' when NEXT_PUBLIC_STORIES_API_BASE_URL is not set. */
export function resolveMybPresignedUrlEndpoint(): string {
  const base = resolveStoriesApiBaseUrl();
  return base ? `${base}${MYB_PRESIGNED_URL_PATH}` : '';
}

/** Lower-case extension without the dot, from the file name or else the MIME subtype. */
export function fileExtensionOf(fileName: string, mimeType?: string): string {
  const lastDot = fileName.lastIndexOf('.');
  if (lastDot > 0) return fileName.slice(lastDot + 1).toLowerCase();
  const subtype = mimeType?.split('/')[1]?.split('+')[0];
  return subtype?.toLowerCase() ?? '';
}

/** File name without extension, letters and digits only (e.g. `My Photo (1).png` → `MyPhoto1`). */
export function safeBaseFileName(fileName: string): string {
  const lastDot = fileName.lastIndexOf('.');
  const base = lastDot > 0 ? fileName.slice(0, lastDot) : fileName;
  return base.trim().replace(/[^a-zA-Z0-9]/g, '') || 'file';
}

export function buildMybPresignRequestBody(options: {
  fileName: string;
  mimeType?: string;
  folderName: string;
}): MybPresignRequestBody {
  const extension = fileExtensionOf(options.fileName, options.mimeType);
  return {
    file_name: safeBaseFileName(options.fileName),
    folder_name: options.folderName,
    file_extension: extension ? `.${extension}` : '',
  };
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function firstString(...values: unknown[]): string | undefined {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return undefined;
}

/**
 * Accepts `{ status_code, data: { s3_presigned_put_url, path, s3_file_name } }`
 * (same envelope as the previous Yuva presign API) plus common flat variants.
 */
export function parseMybPresignResponse(raw: unknown): MybPresignedUpload {
  const root = asRecord(raw) ?? {};
  const data = asRecord(root.data) ?? {};
  const presignedUrl = firstString(
    data.s3_presigned_put_url,
    data.presigned_url,
    data.upload_url,
    root.s3_presigned_put_url,
    root.presigned_url,
    root.upload_url,
  );
  const fileName = firstString(data.s3_file_name, root.s3_file_name, data.file_name);
  const path = firstString(data.path, root.path, data.key, root.key);

  if (!presignedUrl || (!fileName && !path)) {
    const message = firstString(root.message);
    throw new Error(
      message ? `Invalid presigned URL response: ${message}` : 'Invalid presigned URL response',
    );
  }

  return {
    presigned_url: presignedUrl,
    // Exact S3 key basename (path → presigned URL path → s3_file_name); never add a dot.
    s3_file_name: resolvePresignedObjectFileName({
      s3FileName: fileName,
      path,
      presignedUrl,
    }),
  };
}

/**
 * Ask the Voices API for a presigned PUT URL.
 * @param authorization Full header value, e.g. `Bearer <jwt>`.
 */
export async function requestMybPresignedUrl(options: {
  fileName: string;
  mimeType?: string;
  folderName: string;
  authorization: string;
}): Promise<MybPresignedUpload> {
  const endpoint = resolveMybPresignedUrlEndpoint();
  if (!endpoint) {
    throw new Error('NEXT_PUBLIC_STORIES_API_BASE_URL is not configured');
  }

  const body = buildMybPresignRequestBody(options);
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: options.authorization,
    },
    body: JSON.stringify(body),
  });

  const json: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const message = firstString(asRecord(json)?.message);
    throw new Error(
      message
        ? `Failed to get upload URL (${res.status}): ${message}`
        : `Failed to get upload URL (${res.status})`,
    );
  }

  return parseMybPresignResponse(json);
}
