/**
 * Object names for uploaded media.
 *
 * The presign API can return keys with no dot before the extension, e.g.
 * `reels/blog16_1795681747png`. That IS the real S3 object key: the CDN serves
 * `…/reels/blog16_1795681747png` (200) and `…/reels/blog16_1795681747.png` does
 * not exist (403). So names and URLs must be used exactly as returned — never
 * "repaired" by inserting a dot.
 */

/** Basename from a presign `path` or a full https URL, if present. */
export function basenameFromPathOrUrl(value?: string | null): string | null {
  const raw = String(value ?? '').trim();
  if (!raw) return null;
  try {
    if (/^https?:\/\//i.test(raw)) {
      const path = new URL(raw).pathname;
      const base = path.split('/').filter(Boolean).pop();
      return base ? decodeURIComponent(base) : null;
    }
  } catch {
    // fall through
  }
  const base = raw.split('/').filter(Boolean).pop();
  return base?.trim() || null;
}

/**
 * The uploaded object's file name, exactly as stored in S3: from the presign
 * `path`, else the presigned PUT URL's path (the real key), else `s3_file_name`.
 */
export function resolvePresignedObjectFileName(options: {
  s3FileName?: string | null;
  path?: string | null;
  presignedUrl?: string | null;
}): string {
  return (
    basenameFromPathOrUrl(options.path) ||
    basenameFromPathOrUrl(options.presignedUrl) ||
    String(options.s3FileName ?? '').trim()
  );
}
