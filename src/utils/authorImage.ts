import { CDN_BASE_URL } from '@/constants/constants';

/**
 * Extract `/users/...image` path from a raw profile-pic value
 * (path or full URL). Mirrors mybharat_blog_frontend `extractUsersImagePath`.
 */
function extractUsersImagePath(raw: string | null | undefined): string {
  const value = String(raw ?? '').trim();
  if (!value) return '';

  const withSlash = value.match(
    /\/users\/[^?#]*?\.(?:jpg|jpeg|png|gif|webp|svg|bmp|avif|ico)/i,
  );
  if (withSlash) return withSlash[0];

  const withoutSlash = value.match(
    /users\/[^?#]*?\.(?:jpg|jpeg|png|gif|webp|svg|bmp|avif|ico)/i,
  );
  if (withoutSlash) {
    const path = withoutSlash[0];
    return path.startsWith('/') ? path : `/${path}`;
  }

  return value;
}

/**
 * Display URL for header/profile portraits.
 * CDN-relative paths and `/users/...` URLs are rewritten to {@link CDN_BASE_URL}.
 * Same behavior as mybharat_blog_frontend `authorImageDisplaySrc`.
 */
export function authorImageDisplaySrc(
  raw: string | null | undefined,
  cdnOverride?: string,
): string {
  const cdn = (cdnOverride ?? CDN_BASE_URL ?? '').replace(/\/$/, '');
  const normalized = extractUsersImagePath(raw);
  if (!normalized) return '';

  if (/^https?:\/\//i.test(normalized)) {
    // Full URL that still embeds `/users/...` → rewrite onto our CDN host.
    const usersPath = extractUsersImagePath(normalized);
    if (usersPath.startsWith('/users/') && cdn) {
      return `${cdn}${usersPath}`;
    }
    return normalized;
  }

  const path = normalized.startsWith('/') ? normalized : `/${normalized}`;
  if (!cdn) return path;
  return `${cdn}${path}`;
}
