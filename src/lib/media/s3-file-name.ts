/**
 * File names of uploaded media, used exactly as S3 stores them (no dot is
 * added or removed), so the CDN URL always points to the real object.
 */

/** Last path segment of a presign `path` or a full https URL. */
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

/** Uploaded file name: from `path`, else the presigned URL, else `s3_file_name`. */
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
