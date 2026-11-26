const KNOWN_EXTENSIONS = [
  'jpeg',
  'jpg',
  'png',
  'webp',
  'gif',
  'svg',
  'mp4',
  'mov',
  'webm',
  'm4v',
  'ogg',
  'pdf',
] as const;

/**
 * Yuva `get_file_presigned_url` sometimes returns `s3_file_name` like
 * `blog19_1795674935png` (missing `.` before the extension). Insert the dot
 * so CDN URLs resolve and browsers treat the object as the right media type.
 */
export function ensureDotBeforeExtension(
  fileName: string,
  preferredExtension?: string | null,
): string {
  const raw = String(fileName ?? '').trim();
  if (!raw) return raw;

  const preferred = String(preferredExtension ?? '')
    .trim()
    .replace(/^\./, '')
    .toLowerCase();

  if (preferred) {
    const lower = raw.toLowerCase();
    if (lower.endsWith(`.${preferred}`)) return raw;
    if (lower.endsWith(preferred) && !lower.endsWith(`.${preferred}`)) {
      return `${raw.slice(0, raw.length - preferred.length)}.${preferred}`;
    }
    if (!/\.[a-z0-9]+$/i.test(raw)) {
      return `${raw}.${preferred}`;
    }
  }

  for (const ext of KNOWN_EXTENSIONS) {
    const lower = raw.toLowerCase();
    if (lower.endsWith(`.${ext}`)) return raw;
    if (!lower.endsWith(ext)) continue;
    const before = raw.slice(0, raw.length - ext.length);
    // Yuva-style glue: "...4935png" / "...thumb_1jpg"
    if (/[0-9_-]$/.test(before)) {
      return `${before}.${ext}`;
    }
  }

  return raw;
}

/** Basename from a Yuva `path` or a full https URL, if present. */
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
 * Resolve the object file name to use in CDN URLs after a Yuva presign response.
 */
export function resolvePresignedObjectFileName(options: {
  s3FileName?: string | null;
  path?: string | null;
  presignedUrl?: string | null;
  extension?: string | null;
}): string {
  const fromPath = basenameFromPathOrUrl(options.path);
  const fromUrl = basenameFromPathOrUrl(options.presignedUrl);
  const raw =
    fromPath ||
    fromUrl ||
    String(options.s3FileName ?? '').trim();
  return ensureDotBeforeExtension(raw, options.extension);
}

/** Fix already-saved CDN media URLs that are missing `.` before the extension. */
export function repairMediaUrlMissingExtensionDot(
  url: string | null | undefined,
): string {
  const raw = String(url ?? '').trim();
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    const parts = parsed.pathname.split('/');
    const last = parts[parts.length - 1];
    if (!last) return raw;
    const fixed = ensureDotBeforeExtension(decodeURIComponent(last));
    if (fixed === last) return raw;
    parts[parts.length - 1] = encodeURIComponent(fixed).replace(/%2E/gi, '.');
    parsed.pathname = parts.join('/');
    return parsed.toString();
  } catch {
    return ensureDotBeforeExtension(raw);
  }
}
